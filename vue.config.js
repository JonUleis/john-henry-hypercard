module.exports = {
  publicPath: "./",
  productionSourceMap: false,
  chainWebpack: config => {
    if (process.env.NODE_ENV !== "production") return;
    // cssnano rounds calc() to five places, leaving 1/12 em a hair off a pixel
    config.plugin("optimize-css").tap(([options]) => {
      options.cssnanoOptions.preset[1].calc = false;
      return [options];
    });
  }
};
