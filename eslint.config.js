// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  // functions/ and rules-tests/ are separate Node packages with their own tooling.
  globalIgnores(['dist/*', 'functions/*', 'rules-tests/*']),
  expoConfig,
  {
    rules: {
      // TypeScript already checks namespace members; this rule misreads compiled enums
      // (e.g. Notifications.AndroidImportance) and reports false positives.
      'import/namespace': 'off',
    },
  },
]);
