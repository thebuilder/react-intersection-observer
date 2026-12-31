import { fileURLToPath } from "node:url";

const LAYOUT =
  /[\\/]blume[\\/]src[\\/]components[\\/]layout[\\/]PageLayout\.astro(?:\?|$)/;
const DRAWER = fileURLToPath(
  new URL("../components/LandingDrawer.astro", import.meta.url),
);

interface Setup {
  updateConfig: (config: { vite: { plugins: object[] } }) => unknown;
}

/** Lists the docs in the landing page's phone menu. See `LandingDrawer.astro`. */
export const landingDrawer = () => ({
  name: "landing-drawer",
  hooks: {
    "astro:config:setup": ({ updateConfig }: Setup) => {
      const plugin = {
        name: "landing-drawer",
        enforce: "pre",
        resolveId: (source: string, importer?: string) =>
          source === "./DrawerSwitchers.astro" && LAYOUT.test(importer ?? "")
            ? DRAWER
            : undefined,
      };
      updateConfig({ vite: { plugins: [plugin] } });
    },
  },
});
