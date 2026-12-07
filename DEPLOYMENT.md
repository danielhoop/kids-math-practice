# Deploying the web app

The workflow `.github/workflows/web-pages.yml` builds the web app for `/1x1/` and publishes the generated files to the `github-pages` branch of `danielhoop/1x1`. It runs when web files or the workflow change on `main`, and can also be started manually.

## One-time setup

1. Generate a dedicated SSH deploy key without a passphrase: `ssh-keygen -t ed25519 -C "1x1-pages-deploy" -f 1x1-pages-deploy-key`.
2. In `danielhoop/1x1`, open Settings → Deploy keys → Add deploy key. Paste the contents of `1x1-pages-deploy-key.pub` and enable **Allow write access**.
3. In `danielhoop/kids-math-practice`, open Settings → Secrets and variables → Actions. Create a repository secret named `PAGES_DEPLOY_KEY` containing the complete contents of the private key file `1x1-pages-deploy-key`. Never commit or share this private key.
4. Run the **Deploy web app** workflow on `main`. Once it has created the `github-pages` branch, open Settings → Pages in `danielhoop/1x1`, select **Deploy from a branch**, and choose `github-pages` and `/ (root)`. Leave the custom domain empty.
5. Check the Pages deployment and visit https://danielhoop.github.io/1x1/.

The `github-pages` branch is generated output and is replaced by the workflow on each deployment. Keep source files and the showcase README on another branch or in the source repository.
