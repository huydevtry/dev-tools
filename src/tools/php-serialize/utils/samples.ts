export interface PhpSamplePreset {
  id: string;
  label: string;
  php: string;
}

export const PHP_SERIALIZE_SAMPLES: PhpSamplePreset[] = [
  {
    id: 'assoc-array',
    label: 'Associative Array',
    php: 'a:4:{s:2:"id";i:1024;s:4:"name";s:8:"DevTools";s:6:"active";b:1;s:4:"tags";a:3:{i:0;s:3:"php";i:1;s:4:"json";i:2;s:3:"web";}}',
  },
  {
    id: 'utf8-unicode',
    label: 'UTF-8 / Emoji',
    php: 'a:3:{s:8:"greeting";s:14:"Xin chào 🚀";s:4:"city";s:14:"Hồ Chí Minh";s:5:"score";d:99.5;}',
  },
  {
    id: 'php-object',
    label: 'PHP Object',
    php: 'O:8:"UserMeta":3:{s:8:"username";s:7:"huydev1";s:11:"\0*\0roleName";s:5:"admin";s:18:"\0UserMeta\0apiToken";N;}',
  },
];
