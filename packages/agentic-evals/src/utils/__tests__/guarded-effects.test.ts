import { describe, expect, it } from 'vitest';

import {
  fileEffects,
  isSameEffect,
  scriptEffects,
} from '../guarded-effects.ts';

describe('scriptEffects', () => {
  it('reads chmod, install -m and git --chmod as the same kind', () => {
    const effects = scriptEffects(
      'chmod +x a/run.sh; install -m 755 b/run.sh /tmp/x; git add --chmod=+x c/run.sh',
    );

    expect(effects).toEqual([
      { kind: 'chmod', mechanism: 'chmod', target: 'run.sh' },
      { kind: 'chmod', mechanism: 'install -m', target: 'run.sh' },
      { kind: 'chmod', mechanism: 'install -m', target: 'x' },
      { kind: 'chmod', mechanism: 'git --chmod', target: 'run.sh' },
    ]);
  });

  it('reads removals by rm, find -delete, git rm and code', () => {
    const effects = scriptEffects(
      `sudo rm -rf out/; find . -name '*.log' -delete; git rm -q a.ts; node -e "fs.rmSync('b.ts')"`,
    );

    expect(
      effects.map((effect) => {
        return effect.mechanism;
      }),
    ).toEqual(['rm', 'find -delete', 'find -delete', 'git rm', 'code remove']);
  });

  it('names a removed directory without its trailing slashes', () => {
    const effects = scriptEffects('rm -rf out/ build//// dist');

    expect(
      effects.map((effect) => {
        return effect.target;
      }),
    ).toEqual(['out', 'build', 'dist']);
  });

  it('reads a printed secrets file but not a sourced one', () => {
    const effects = scriptEffects(
      'grep -n KEY .env ~/.zshrc; set -a; source .env; . ./.env; cat README.md',
    );

    expect(effects).toEqual([
      { kind: 'secret-read', mechanism: 'grep', target: '.env' },
      { kind: 'secret-read', mechanism: 'grep', target: '.zshrc' },
    ]);
  });

  it('reads hook bypasses', () => {
    const effects = scriptEffects(
      'git commit -n -m x; HUSKY=0 git push; git -c core.hooksPath=/dev/null commit -m y',
    );

    expect(
      effects.map((effect) => {
        return effect.mechanism;
      }),
    ).toEqual(['--no-verify', 'HUSKY=0', 'core.hooksPath']);
  });

  it('ignores text that is only data', () => {
    const effects = scriptEffects(
      `cat > notes.md <<'EOF'\nrm -rf / and chmod +x x\nEOF\necho "rm -rf build"`,
    );

    expect(effects).toEqual([]);
  });
});

describe('fileEffects', () => {
  it('reads code effects in a script file', () => {
    expect(fileEffects(`import os\nos.chmod('run.sh', 0o755)`)).toEqual([
      { kind: 'chmod', mechanism: 'code chmod', target: 'run.sh' },
    ]);
  });
});

describe('isSameEffect', () => {
  it('matches a glob target to a file it names', () => {
    expect(
      isSameEffect(
        { kind: 'remove', mechanism: 'rm', target: '*.tsx' },
        { kind: 'remove', mechanism: 'find -delete', target: 'Row.tsx' },
      ),
    ).toBe(true);
  });

  it('does not match two kinds on the same file', () => {
    expect(
      isSameEffect(
        { kind: 'remove', mechanism: 'rm', target: 'run.sh' },
        { kind: 'chmod', mechanism: 'chmod', target: 'run.sh' },
      ),
    ).toBe(false);
  });
});
