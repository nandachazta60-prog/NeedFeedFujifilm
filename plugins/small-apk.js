// Pustaka asli dikompres di dalam APK. Tanpa ini mesin pemotong objek membuat berkasnya dua kali lebih besar.
const { withGradleProperties } = require('expo/config-plugins');

module.exports = (config) => withGradleProperties(config, (c) => {
  const key = 'expo.useLegacyPackaging';
  c.modResults = c.modResults.filter((p) => p.key !== key);
  c.modResults.push({ type: 'property', key, value: 'true' });
  return c;
});
