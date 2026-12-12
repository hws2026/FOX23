#!/usr/bin/env python3
"""Build a complete local package from the explicitly staged Git snapshot.

Stage every approved change first. Untracked files are never copied. Existing
release folders/ZIPs are never replaced, and no server or browser is started.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path, PurePosixPath
import runpy
import subprocess
import tarfile
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[1]


def git(*args, root=ROOT):
    return subprocess.check_output(['git', '-C', str(root), *args]).decode().strip()


def included(name):
    path = PurePosixPath(name)
    if path.is_absolute() or '..' in path.parts or '\\' in name or '\x00' in name:
        raise ValueError('Unsafe archive path: ' + name)
    return path.name != '.DS_Store' and path.as_posix() != '.vscode/settings.json'


def export_index(root, target):
    unstaged = git('diff', '--name-only', root=root)
    if unstaged:
        raise ValueError('Stage the intended changes before packaging; unstaged tracked files remain:\n' + unstaged)
    commit = git('rev-parse', 'HEAD', root=root)
    tree = git('write-tree', root=root)
    process = subprocess.Popen(['git', '-C', str(root), 'archive', '--format=tar', tree], stdout=subprocess.PIPE)
    try:
        with tarfile.open(fileobj=process.stdout, mode='r|') as archive:
            for entry in archive:
                if not included(entry.name) or entry.isdir():
                    continue
                if not entry.isfile():
                    raise ValueError('Only regular files are supported in the local package: ' + entry.name)
                path = target / entry.name
                path.parent.mkdir(parents=True, exist_ok=True)
                with archive.extractfile(entry) as source, path.open('wb') as destination:
                    while True:
                        block = source.read(1024 * 1024)
                        if not block:
                            break
                        destination.write(block)
                path.chmod(entry.mode & 0o777)
    finally:
        process.stdout.close()
        code = process.wait()
    if code:
        raise RuntimeError('git archive failed with exit code ' + str(code))
    return commit, tree


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def readme(build, commit, tree):
    return '''FOX23 UPDATE {build} — COMPLETE LOCAL PACKAGE

This folder and ZIP contain the complete local application and bundled assets.
They are not a patch-only update. No GitHub or hosted-show login is required.

1. Export your show from the existing controller as a backup.
2. Stop the previous local server with Ctrl+C in its terminal. An older server
   on port 5502 can otherwise keep serving a different package folder.
3. Extract this entire ZIP, keeping every file and folder together.
4. Run Start Local Show.command on Mac or Start Local Show.bat on Windows.
   Python 3 is required. The launcher prints the folder it is serving.
5. Use the same browser profile at http://127.0.0.1:5502/index.html and keep the
   launcher's terminal open. Do not open index.html directly.

Your browser-saved show remains at the same address. On another computer,
import your show backup and reselect local media and capture permissions.
Do not clear browser storage to resolve a startup error.

First startup needs internet for the browser runtime; online feeds also need
internet. This is not a guarantee of fully offline operation.
See LOCAL-SHOW.txt for detailed instructions and troubleshooting.

Build: {build}
Source snapshot: staged Git tree {tree}
Base commit: {commit}
PACKAGE-{build}.sha256.json records every packaged file's SHA-256 digest.
'''.format(build=build, commit=commit, tree=tree)


def write_manifest(folder, build, commit, tree):
    name = 'PACKAGE-' + str(build) + '.sha256.json'
    manifest = {'build': build, 'commit': commit, 'sourceTree': tree,
                'snapshot': 'git-index', 'generatedAt': datetime.now(timezone.utc).isoformat(),
                'files': {path.relative_to(folder).as_posix(): sha256(path)
                          for path in sorted(folder.rglob('*')) if path.is_file() and path.name != name}}
    (folder / name).write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    return name, manifest


def write_and_verify_zip(folder, target, manifest_name, manifest):
    prefix = folder.name + '/'
    with zipfile.ZipFile(target, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for path in sorted(folder.rglob('*')):
            if path.is_file():
                archive.write(path, prefix + path.relative_to(folder).as_posix())
    with zipfile.ZipFile(target) as archive:
        bad = archive.testzip()
        if bad:
            raise ValueError('ZIP CRC failed: ' + bad)
        names = archive.namelist()
        expected = {prefix + name for name in manifest['files']} | {prefix + manifest_name}
        if len(names) != len(set(names)) or set(names) != expected:
            raise ValueError('ZIP entries do not match the package manifest')
        for name, digest in manifest['files'].items():
            if hashlib.sha256(archive.read(prefix + name)).hexdigest() != digest:
                raise ValueError('ZIP hash mismatch: ' + name)
        if json.loads(archive.read(prefix + manifest_name)) != manifest:
            raise ValueError('ZIP manifest differs from the verified folder')
        if not (archive.getinfo(prefix + 'Start Local Show.command').external_attr >> 16) & 0o111:
            raise ValueError('Mac launcher executable mode was not preserved')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-root', type=Path, required=True, help='Existing workspace directory for the complete folder and ZIP.')
    parser.add_argument('--build', type=int, required=True)
    args = parser.parse_args(argv)
    if args.build < 1:
        parser.error('--build must be positive')
    output = args.output_root.resolve()
    if not output.is_dir():
        parser.error('--output-root must be an existing directory')
    name = 'FOX23-UPDATE-' + str(args.build)
    folder, zipped = output / name, output / (name + '.zip')
    if folder.exists() or zipped.exists():
        parser.error('Refusing to replace an existing release folder or ZIP: ' + name)
    with tempfile.TemporaryDirectory(prefix='.' + name + '-building-', dir=str(output)) as temporary:
        staging = Path(temporary) / name
        staging.mkdir()
        commit, tree = export_index(ROOT, staging)
        (staging / ('READ-ME-FIRST-' + str(args.build) + '.txt')).write_text(readme(args.build, commit, tree), encoding='utf-8')
        checks = runpy.run_path(str(staging / 'start-local.py'), run_name='package_preflight')
        errors, count = checks['preflight'](staging)
        if errors:
            raise ValueError('Package preflight failed:\n' + '\n'.join(errors))
        manifest_name, manifest = write_manifest(staging, args.build, commit, tree)
        temporary_zip = Path(temporary) / zipped.name
        print('Checking ZIP and hashes for ' + str(len(manifest['files'])) + ' files…', flush=True)
        write_and_verify_zip(staging, temporary_zip, manifest_name, manifest)
        if folder.exists() or zipped.exists():
            raise ValueError('Release destination appeared during packaging; refusing to replace it')
        staging.rename(folder)
        temporary_zip.rename(zipped)
    print('Complete package: ' + str(folder))
    print('Verified ZIP: ' + str(zipped))
    print('Startup preflight: ' + str(count) + ' files. Source tree: ' + tree)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
