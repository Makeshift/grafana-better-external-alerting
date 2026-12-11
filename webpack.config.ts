import type { Configuration } from 'webpack';
import { merge } from 'webpack-merge';
import grafanaConfig, { type Env } from './.config/webpack/webpack.config';

const config = async (env: Env): Promise<Configuration> => {
  const baseConfig = await grafanaConfig(env);

  // Grafana shares react-dom/client with plugins; bundling a second copy would break hooks.
  return merge(baseConfig, {
    externals: ['react-dom/client'],
  });
};

export default config;
