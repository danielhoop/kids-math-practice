import config from "./playwright.config";
export default {
  ...config,
  projects: config.projects?.filter(({ name }) => ["chromium", "phone"].includes(name)).map((project) => ({
    ...project,
    use: {
      ...project.use,
      launchOptions: { executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" },
    },
  })),
};
