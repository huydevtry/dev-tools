import { describe, expect, it } from 'vitest';
import { isCurlCommand, parseCurlCommand, tokenizeShellCommand } from '../curlParser';

describe('curlParser', () => {
  it('detects curl commands', () => {
    expect(isCurlCommand('curl https://example.com')).toBe(true);
    expect(isCurlCommand('  CURL --url https://example.com')).toBe(true);
    expect(isCurlCommand('https://example.com')).toBe(false);
  });

  it('tokenizes multiline curl with single and double quotes', () => {
    const tokens = tokenizeShellCommand(
      `curl --url 'https://example.com/a' \\\n  -H 'Accept: application/json' \\\n  --data-raw '{"ok":true}'`,
    );
    expect(tokens).toEqual([
      'curl',
      '--url',
      'https://example.com/a',
      '-H',
      'Accept: application/json',
      '--data-raw',
      '{"ok":true}',
    ]);
  });

  it('parses the user-provided multiline curl with --url, headers, and --data-raw', () => {
    const input = `curl --url 'https://hifpt-api-stag.fpt.vn/v132/author/family-groups/delete' \\
  -H 'sec-ch-ua-platform: "Android"' \\
  -H 'Authorization: Bearer A' \\
  -H 'Referer: http://localhost:3000/' \\
  -H 'sec-ch-ua: "Chromium";v="158", "Not.A/Brand";v="24", "Google Chrome";v="158"' \\
  -H 'sec-ch-ua-mobile: ?1' \\
  -H 'User-Agent: Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36' \\
  -H 'Accept: application/json, text/plain, /' \\
  -H 'Content-Type: application/json' \\
  -H 'Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' \\
  --data-raw '{"groupId":7}'`;

    const parsed = parseCurlCommand(input);
    expect(parsed).not.toBeNull();
    expect(parsed?.method).toBe('POST');
    expect(parsed?.url).toBe('https://hifpt-api-stag.fpt.vn/v132/author/family-groups/delete');
    expect(parsed?.headers).toHaveLength(9);
    expect(parsed?.headers.find((h) => h.key === 'Authorization')?.value).toBe('Bearer A');
    expect(parsed?.headers.find((h) => h.key === 'Token')?.value).toBe(
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.',
    );
    expect(parsed?.bodyMode).toBe('json');
    expect(parsed?.bodyText).toBe('{\n  "groupId": 7\n}');
  });

  it('parses explicit -X method, positional URL, and form-urlencoded body', () => {
    const input = `curl -X PUT "https://api.example.com/profile?tab=1" -H "Content-Type: application/x-www-form-urlencoded" -d "name=huy&role=dev"`;
    const parsed = parseCurlCommand(input);
    expect(parsed?.method).toBe('PUT');
    expect(parsed?.url).toBe('https://api.example.com/profile?tab=1');
    expect(parsed?.bodyMode).toBe('form');
    expect(parsed?.formRows).toHaveLength(2);
    expect(parsed?.formRows[0]).toMatchObject({ key: 'name', value: 'huy', enabled: true });
    expect(parsed?.formRows[1]).toMatchObject({ key: 'role', value: 'dev', enabled: true });
  });

  it('parses basic auth (-u) and GET without data', () => {
    const parsed = parseCurlCommand(`curl -u admin:s3cr3t https://api.example.com/me`);
    expect(parsed?.method).toBe('GET');
    expect(parsed?.url).toBe('https://api.example.com/me');
    expect(parsed?.auth).toEqual({
      type: 'basic',
      basicUsername: 'admin',
      basicPassword: 's3cr3t',
    });
  });
});
