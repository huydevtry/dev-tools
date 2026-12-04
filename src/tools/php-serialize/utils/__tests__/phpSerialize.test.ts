import { describe, expect, it } from 'vitest';
import {
  detectInputFormat,
  serializeFromJson,
  serializePhp,
  unserializePhp,
  unserializeToJson,
} from '../phpSerialize';

describe('phpSerialize', () => {
  describe('unserializePhp', () => {
    it('parses primitive types (null, boolean, int, float, string)', () => {
      expect(unserializePhp('N;')).toBeNull();
      expect(unserializePhp('b:1;')).toBe(true);
      expect(unserializePhp('b:0;')).toBe(false);
      expect(unserializePhp('i:42;')).toBe(42);
      expect(unserializePhp('i:-123;')).toBe(-123);
      expect(unserializePhp('d:3.14;')).toBeCloseTo(3.14);
      expect(unserializePhp('d:INF;')).toBe(Infinity);
      expect(unserializePhp('d:-INF;')).toBe(-Infinity);
      expect(unserializePhp('d:NAN;')).toBeNaN();
      expect(unserializePhp('s:5:"hello";')).toBe('hello');
      expect(unserializePhp('s:0:"";')).toBe('');
    });

    it('handles UTF-8 multibyte strings and emojis by exact byte length', () => {
      // "Xin chào 🚀" is 10 UTF-16 chars, 14 UTF-8 bytes
      const serialized = 's:14:"Xin chào 🚀";';
      expect(unserializePhp(serialized)).toBe('Xin chào 🚀');

      const vietnamese = 's:14:"Hồ Chí Minh";';
      expect(unserializePhp(vietnamese)).toBe('Hồ Chí Minh');
    });

    it('parses sequential arrays into JS arrays and associative/sparse arrays into objects', () => {
      expect(unserializePhp('a:3:{i:0;s:1:"a";i:1;s:1:"b";i:2;s:1:"c";}')).toEqual([
        'a',
        'b',
        'c',
      ]);

      expect(
        unserializePhp('a:2:{s:4:"name";s:4:"John";s:3:"age";i:30;}'),
      ).toEqual({
        name: 'John',
        age: 30,
      });

      // Sparse integer keys should become an object to preserve indices
      expect(unserializePhp('a:2:{i:0;s:1:"a";i:2;s:1:"c";}')).toEqual({
        '0': 'a',
        '2': 'c',
      });
    });

    it('parses nested arrays and objects', () => {
      const input =
        'a:2:{s:4:"user";a:2:{s:2:"id";i:1;s:5:"roles";a:2:{i:0;s:5:"admin";i:1;s:6:"editor";}}s:6:"active";b:1;}';
      expect(unserializePhp(input)).toEqual({
        user: {
          id: 1,
          roles: ['admin', 'editor'],
        },
        active: true,
      });
    });

    it('parses PHP objects (O:...) and normalizes visibility prefixes', () => {
      const input =
        'O:8:"UserMeta":3:{s:8:"username";s:7:"huydev1";s:11:"\0*\0roleName";s:5:"admin";s:18:"\0UserMeta\0apiToken";N;}';
      expect(unserializePhp(input)).toEqual({
        __php_class: 'UserMeta',
        username: 'huydev1',
        roleName: 'admin',
        apiToken: null,
      });

      expect(unserializePhp(input, { preservePhpObjects: false })).toEqual({
        username: 'huydev1',
        roleName: 'admin',
        apiToken: null,
      });
    });

    it('parses custom Serializable (C:...) and references (r:/R:)', () => {
      const custom = 'C:11:"ArrayObject":14:{x:i:0;a:0:{};m}';
      expect(unserializePhp(custom)).toEqual({
        __php_class: 'ArrayObject',
        __serialized: 'x:i:0;a:0:{};m',
      });

      const withRef = 'a:2:{s:1:"a";s:5:"hello";s:1:"b";r:2;}';
      expect(unserializePhp(withRef)).toEqual({
        a: 'hello',
        b: 'hello',
      });
    });

    it('throws descriptive errors on malformed input', () => {
      expect(() => unserializePhp('')).toThrow(/empty/i);
      expect(() => unserializePhp('s:10:"short";')).toThrow(/exceeds/i);
      expect(() => unserializePhp('x:1;')).toThrow(/Unsupported/i);
      expect(() => unserializePhp('i:42;extra')).toThrow(/trailing/i);
    });
  });

  describe('serializePhp & serializeFromJson', () => {
    it('serializes primitives, arrays, and objects accurately', () => {
      expect(serializePhp(null)).toBe('N;');
      expect(serializePhp(true)).toBe('b:1;');
      expect(serializePhp(false)).toBe('b:0;');
      expect(serializePhp(42)).toBe('i:42;');
      expect(serializePhp(3.5)).toBe('d:3.5;');
      expect(serializePhp('Xin chào 🚀')).toBe('s:14:"Xin chào 🚀";');
      expect(serializePhp(['a', 'b'])).toBe('a:2:{i:0;s:1:"a";i:1;s:1:"b";}');
      expect(serializePhp({ name: 'John', age: 30 })).toBe(
        'a:2:{s:4:"name";s:4:"John";s:3:"age";i:30;}',
      );
    });

    it('restores PHP objects when __php_class is present', () => {
      const json = JSON.stringify({
        __php_class: 'stdClass',
        foo: 'bar',
        count: 2,
      });
      expect(serializeFromJson(json, { restorePhpObjects: true })).toBe(
        'O:8:"stdClass":2:{s:3:"foo";s:3:"bar";s:5:"count";i:2;}',
      );
      expect(serializeFromJson(json, { restorePhpObjects: false })).toBe(
        'a:3:{s:11:"__php_class";s:8:"stdClass";s:3:"foo";s:3:"bar";s:5:"count";i:2;}',
      );
    });

    it('supports round-trip conversion between PHP and JSON', () => {
      const phpInput =
        'a:3:{s:8:"greeting";s:14:"Xin chào 🚀";s:5:"items";a:2:{i:0;i:10;i:1;d:20.5;}s:6:"active";b:1;}';
      const json = unserializeToJson(phpInput, { indent: 2 });
      const backToPhp = serializeFromJson(json);
      expect(backToPhp).toBe(phpInput);
    });

    it('throws on invalid JSON input', () => {
      expect(() => serializeFromJson('')).toThrow(/empty/i);
      expect(() => serializeFromJson('{invalid json')).toThrow();
    });
  });

  describe('detectInputFormat', () => {
    it('detects php serialized strings, json, and unknown inputs', () => {
      expect(detectInputFormat('a:1:{s:1:"a";i:1;}')).toBe('php');
      expect(detectInputFormat('s:5:"hello";')).toBe('php');
      expect(detectInputFormat('{"a": 1}')).toBe('json');
      expect(detectInputFormat('[1, 2, 3]')).toBe('json');
      expect(detectInputFormat('   ')).toBe('unknown');
    });
  });
});
