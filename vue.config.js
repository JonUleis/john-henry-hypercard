module.exports = {
  // From the root, so a song's link loads it at any depth
  publicPath: "/",
  productionSourceMap: false,
  // Shared songs from the worker, run beside it with `wrangler dev`
  devServer: { proxy: { "/api": { target: "http://localhost:8787" } } },
  chainWebpack: config => {
    if (process.env.NODE_ENV !== "production") return;
    // cssnano rounds calc() to five places, leaving 1/12 em a hair off a pixel,
    // and writes 0px as 0, which max() rejects beside a length
    config.plugin("optimize-css").tap(([options]) => {
      Object.assign(options.cssnanoOptions.preset[1], {
        calc: false,
        convertValues: false
      });
      return [options];
    });
  }
};
