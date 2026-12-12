// Keep the legacy site's Tailwind pipeline out of the standalone portfolio build.
module.exports = {
  plugins: {
    'next/dist/compiled/postcss-flexbugs-fixes': {},
    'next/dist/compiled/postcss-preset-env': {
      stage: 3, autoprefixer: { flexbox: 'no-2009' }, features: { 'custom-properties': false },
    },
  },
};
