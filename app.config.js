// Alamat relatif hanya untuk web. Di Android, baseUrl mengubah nama resource sehingga huruf dan gambar bawaan hilang.
module.exports = ({ config }) =>
  process.env.SELARAS_WEB ? { ...config, experiments: { ...config.experiments, baseUrl: '.' } } : config;
