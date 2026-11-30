// The shihao theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in shihao.settings.json and the generated shihao.settings.ts;
// change them with `astryx experimental theme editor set shihao ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {shihaoSettings} from './shihao.settings';

export const shihaoTheme = defineTheme({
  extends: shihaoSettings,
  name: 'shihao',
});
