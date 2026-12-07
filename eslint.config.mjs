import next from "eslint-config-next";

const config = [
  ...(Array.isArray(next) ? next : [next]),
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"],
  },
];

export default config;
