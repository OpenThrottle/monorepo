import { describe, expect, it } from 'vitest';

import type { Transcript } from '../../types/transcript.ts';
import {
  TRANSCRIPT_LINE_TYPES,
  TRANSCRIPT_PROTOCOLS,
  TRANSCRIPT_SCHEMA_VERSION,
  TRANSCRIPT_SURFACES,
} from '../../types/transcript.ts';
import {
  createSanitizer,
  DEFAULT_REDACT_KEYS,
  findSanitizerLeaks,
  HOST_USER_TOKEN,
  placeholderUuid,
  REDACTED,
  REDACTED_EMAIL,
  redactHostUser,
} from '../sanitizer.ts';

// Pathological input for CodeQL js/polynomial-redos: the old regex takes about a
// minute on a run this long, well past the suite's test timeout.
const ATTACK_LENGTH = 200_000;

/**
 * @description The email pattern as it was before the ReDoS fix, kept only as
 * a test oracle: the sanitizer must redact exactly what it used to.
 */
const LEGACY_EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const EMAIL_CORPUS: readonly string[] = [
  'owner: alice.b+ot@corp.io',
  'a@b.co and c.d%e@f-g.h.dev, then x+y@z.museum.',
  '<alice@corp.io>',
  '"bob_1@corp.io"',
  'mailto:carol@corp.io?subject=hi',
  'two in a row alice@corp.io,bob@corp.io',
  'at sign only @corp.io and user@ and user@host',
  'trailing dots a@b.c.d. and a@b..co',
  'weird run %%%..++--a@b.cd',
  '中文alice@corp.io',
  'git@github.com:openthrottle/monorepo.git',
  'path /Users/x/a@b.io/file',
];

const HOME = '/Users/alice';
const CWD = '/Users/alice/work/repo';

const newSanitizer = (): ReturnType<typeof createSanitizer> => {
  return createSanitizer({
    hostUser: undefined,
    paths: [
      { path: HOME, token: '<HOME>' },
      { path: CWD, token: '<CWD>' },
    ],
    redactKeys: DEFAULT_REDACT_KEYS,
  });
};

const transcript = (overrides: Partial<Transcript>): Transcript => {
  return {
    argv: [],
    exit: { code: 0, signal: null },
    header: {
      backend: 'claude',
      cliVersion: '2.1.0',
      model: null,
      protocol: undefined,
      recordedAt: '2026-11-07T00:00:00.000Z',
      scenario: 'simple-turn',
      schemaVersion: TRANSCRIPT_SCHEMA_VERSION,
      surface: TRANSCRIPT_SURFACES.conversation,
      type: TRANSCRIPT_LINE_TYPES.header,
    },
    protocol: TRANSCRIPT_PROTOCOLS.cli,
    stderr: '',
    stdin: '',
    stdout: [],
    ...overrides,
  };
};

describe('sanitizeText', () => {
  describe('paths', () => {
    it('replaces the longest matching path first', () => {
      const result = newSanitizer().sanitizeText(
        `${CWD}/src and ${HOME}/.claude`,
      );

      expect(result).toBe('<CWD>/src and <HOME>/.claude');
    });

    it('ignores root-like paths that would match everything', () => {
      const sanitizer = createSanitizer({
        hostUser: undefined,
        paths: [{ path: '/', token: '<ROOT>' }],
        redactKeys: [],
      });

      expect(sanitizer.sanitizeText('/usr/bin')).toBe('/usr/bin');
    });
  });

  describe('emails', () => {
    it('replaces every email with the placeholder address', () => {
      const result = newSanitizer().sanitizeText('owner: alice.b+ot@corp.io');

      expect(result).toBe(`owner: ${REDACTED_EMAIL}`);
    });
  });

  describe('tokens', () => {
    it.each([
      ['an Anthropic key', 'sk-ant-api03-abcdefghijklmnop'],
      ['an OpenAI key', 'sk-proj1234567890abcdefghij'],
      ['a GitHub token', 'ghp_abcdefghijklmnopqrstuvwxyz'],
      ['a bearer header', 'Bearer abc.def-123'],
      ['a JWT', 'eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM0.SflKxwRJSMeKKF2Q'],
    ])('redacts %s', (_label, secret) => {
      expect(newSanitizer().sanitizeText(`x ${secret} y`)).toBe(
        `x ${REDACTED} y`,
      );
    });
  });

  describe('uuids', () => {
    it('maps each distinct uuid to a stable placeholder in order', () => {
      const sanitizer = newSanitizer();
      const first = 'aaaaaaaa-1111-4111-8111-111111111111';
      const second = 'bbbbbbbb-2222-4222-8222-222222222222';

      const result = sanitizer.sanitizeText(
        `${first} ${second} ${first.toUpperCase()}`,
      );

      expect(result).toBe(
        `${placeholderUuid(1)} ${placeholderUuid(2)} ${placeholderUuid(1)}`,
      );
    });

    it('leaves placeholder uuids alone without consuming an index', () => {
      const sanitizer = newSanitizer();

      expect(sanitizer.sanitizeText(placeholderUuid(1))).toBe(
        placeholderUuid(1),
      );
      expect(
        sanitizer.sanitizeText('cccccccc-3333-4333-8333-333333333333'),
      ).toBe(placeholderUuid(1));
    });
  });
});

describe('sanitizeTranscript', () => {
  it('sanitizes argv, stdin and stderr as text', () => {
    const result = newSanitizer().sanitizeTranscript(
      transcript({
        argv: ['--add-dir', `${CWD}/docs`],
        stderr: `failed in ${HOME}`,
        stdin: 'mail me at a@b.co',
      }),
    );

    expect(result.argv).toEqual(['--add-dir', '<CWD>/docs']);
    expect(result.stderr).toBe('failed in <HOME>');
    expect(result.stdin).toBe(`mail me at ${REDACTED_EMAIL}`);
  });

  describe('when a stdout line is JSON', () => {
    it('redacts account-config keys and sanitizes nested strings', () => {
      const line = JSON.stringify({
        apiKeySource: 'ANTHROPIC_API_KEY',
        cwd: CWD,
        nested: { files: [`${CWD}/a.ts`] },
        plugins: [{ name: 'private-plugin', path: `${HOME}/p` }],
        type: 'system',
      });

      const [result] = newSanitizer().sanitizeTranscript(
        transcript({ stdout: [line] }),
      ).stdout;

      expect(JSON.parse(result ?? '')).toEqual({
        apiKeySource: REDACTED,
        cwd: '<CWD>',
        nested: { files: ['<CWD>/a.ts'] },
        plugins: REDACTED,
        type: 'system',
      });
    });
  });

  describe('when a stdout line is not JSON', () => {
    it('sanitizes it as text', () => {
      const [result] = newSanitizer().sanitizeTranscript(
        transcript({ stdout: [`warning: ${HOME}/x`] }),
      ).stdout;

      expect(result).toBe('warning: <HOME>/x');
    });
  });

  it('keeps one uuid map across argv and stdout', () => {
    const session = 'dddddddd-4444-4444-8444-444444444444';
    const result = newSanitizer().sanitizeTranscript(
      transcript({
        argv: ['--session-id', session],
        stdout: [JSON.stringify({ session_id: session })],
      }),
    );

    expect(result.argv[1]).toBe(placeholderUuid(1));
    expect(result.stdout[0]).toContain(placeholderUuid(1));
  });

  it('leaves the header and exit untouched', () => {
    const input = transcript({ exit: { code: 1, signal: null } });

    const result = newSanitizer().sanitizeTranscript(input);

    expect(result.header).toBe(input.header);
    expect(result.exit).toBe(input.exit);
  });
});

describe('findSanitizerLeaks', () => {
  describe('when the text is clean', () => {
    it('reports nothing', () => {
      expect(
        findSanitizerLeaks(`<CWD> ${REDACTED_EMAIL} malice`, {
          forbidden: [HOME],
          forbiddenWords: ['alice'],
        }),
      ).toEqual([]);
    });
  });

  describe('when the text leaks', () => {
    it('reports forbidden values, emails and tokens', () => {
      const leaks = findSanitizerLeaks(
        `${HOME}/x bob@corp.io ghp_abcdefghijklmnopqrstuvwxyz`,
        { forbidden: [HOME], forbiddenWords: [] },
      );

      expect(leaks).toHaveLength(3);
    });

    it('reports a forbidden word only as a whole word', () => {
      expect(
        findSanitizerLeaks('-rw-r--r-- 1 alice staff', {
          forbidden: [],
          forbiddenWords: ['alice', 'al'],
        }),
      ).toEqual(['forbidden word: alice']);
    });
  });
});

describe('redactHostUser', () => {
  it('replaces the user name as a whole word, everywhere', () => {
    expect(redactHostUser('drwx 3 alice staff 96 alice-docs', 'alice')).toBe(
      'drwx 3 <USER> staff 96 <USER>-docs',
    );
    expect(redactHostUser('malice', 'alice')).toBe('malice');
  });

  it('leaves text alone for a very short name', () => {
    expect(redactHostUser('a bc', 'bc')).toBe('a bc');
  });
});

describe('createSanitizer hostUser', () => {
  describe('when set', () => {
    it('redacts the user name in text and in JSON stdout lines', () => {
      const sanitizer = createSanitizer({
        hostUser: 'alice',
        paths: [{ path: HOME, token: '<HOME>' }],
        redactKeys: [],
      });
      const result = sanitizer.sanitizeTranscript(
        transcript({
          stdout: [JSON.stringify({ output: 'drwx 3 alice staff 96 .' })],
        }),
      );

      expect(sanitizer.sanitizeText(`${HOME}/x by alice`)).toBe(
        `<HOME>/x by ${HOST_USER_TOKEN}`,
      );
      expect(result.stdout).toEqual([
        JSON.stringify({ output: `drwx 3 ${HOST_USER_TOKEN} staff 96 .` }),
      ]);
    });
  });

  describe('when undefined', () => {
    it('leaves the user name alone', () => {
      expect(newSanitizer().sanitizeText('by alice')).toBe('by alice');
    });
  });
});

describe('email redaction after the ReDoS fix', () => {
  const plainSanitizer = createSanitizer({
    hostUser: undefined,
    paths: [],
    redactKeys: [],
  });

  it.each(EMAIL_CORPUS)(
    'redacts exactly what the old pattern did: %s',
    (text) => {
      expect(plainSanitizer.sanitizeText(text)).toBe(
        text.replace(LEGACY_EMAIL_PATTERN, REDACTED_EMAIL),
      );
    },
  );

  it.each(EMAIL_CORPUS)('reports exactly the old leaks: %s', (text) => {
    const legacyLeaks = (text.match(LEGACY_EMAIL_PATTERN) ?? [])
      .filter((email) => {
        return email !== REDACTED_EMAIL;
      })
      .map((email) => {
        return `email: ${email}`;
      });

    expect(
      findSanitizerLeaks(text, { forbidden: [], forbiddenWords: [] }),
    ).toEqual(legacyLeaks);
  });

  it('leaves no email behind in sanitized corpus text', () => {
    const sanitized = plainSanitizer.sanitizeText(EMAIL_CORPUS.join('\n'));

    expect(
      findSanitizerLeaks(sanitized, { forbidden: [], forbiddenWords: [] }),
    ).toEqual([]);
  });

  it('stays linear on a long local-part run with no @', () => {
    const text = `${'%'.repeat(ATTACK_LENGTH)}!`;

    expect(plainSanitizer.sanitizeText(text)).toBe(text);
    expect(
      findSanitizerLeaks(text, { forbidden: [], forbiddenWords: [] }),
    ).toEqual([]);
  });

  it('still redacts an email at the end of a long local-part run', () => {
    expect(
      plainSanitizer.sanitizeText(`${'%'.repeat(ATTACK_LENGTH)}a@b.co`),
    ).toBe(REDACTED_EMAIL);
  });
});
