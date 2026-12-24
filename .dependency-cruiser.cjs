/** Module boundaries. The allowed dependencies are listed in docs/codemap.md. */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "lib-stays-pure",
      comment: "Architecture Guild, Separation of concerns",
      severity: "error",
      from: { path: "^lib/" },
      to: { path: "^(components|app|hooks)/" },
    },
    {
      name: "hooks-below-ui",
      comment: "Architecture Guild, Folder structure",
      severity: "error",
      from: { path: "^hooks/" },
      to: { path: "^(components|app)/" },
    },
    {
      name: "client-code-without-server-libs",
      comment: "codemap: lib/db, lib/auth and lib/config are server-only",
      severity: "error",
      from: { path: "^(components|hooks)/" },
      to: { path: "^lib/(db|auth|config)/" },
    },
    {
      name: "api-without-interface-text",
      comment: "The API returns error codes, never interface text",
      severity: "error",
      from: { path: "^app/api/" },
      to: { path: "^lib/messages/" },
    },
    {
      name: "icons-only-through-the-wrapper",
      comment: "components/art/Icon.tsx is the one entry point of the icon set",
      severity: "error",
      from: { pathNot: "^components/art/Icon\\.tsx$" },
      to: { path: "(^|node_modules/)lucide-react(/|$)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "^(lib/db/generated/|\\.next/|next-env\\.d\\.ts$)" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};
