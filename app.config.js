const { withGradleProperties } = require('expo/config-plugins');

// Penyusutan kode (R8) merusak modul galeri di APK rilis, jadi dimatikan. APK sedikit lebih besar.
const tanpaPenyusutan = (config) =>
  withGradleProperties(config, (c) => {
    for (const key of ['android.enableMinifyInReleaseBuilds', 'android.enableShrinkResourcesInReleaseBuilds']) {
      c.modResults = c.modResults.filter((p) => p.key !== key);
      c.modResults.push({ type: 'property', key, value: 'false' });
    }
    return c;
  });

// Alamat relatif hanya untuk web. Di Android, baseUrl mengubah nama resource sehingga huruf dan gambar bawaan hilang.
module.exports = ({ config }) =>
  tanpaPenyusutan(process.env.SELARAS_WEB ? { ...config, experiments: { ...config.experiments, baseUrl: '.' } } : config);
