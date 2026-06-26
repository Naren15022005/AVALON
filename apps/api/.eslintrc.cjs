module.exports = {
  extends: ["@avalon/config/eslint.base.cjs"],
  parserOptions: {
    project: "tsconfig.json",
    tsconfigRootDir: __dirname,
  },
};
