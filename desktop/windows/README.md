# PRIDE Social Network for Windows (Microsoft Store)

A small Tauri 2 / WebView2 app that opens https://pride.aibyteconsult.com/ in its own window.
Pages of the social network stay inside the app; any other link opens in the default browser.
No IPC is exposed to the website (empty capability).

## Build the Store package

GitHub → Actions → **Windows app (MSIX for Microsoft Store)** → *Run workflow*, and fill in
the values from Partner Center → the app → Product management → **Product identity**:

| Input | Partner Center field |
|---|---|
| identity_name | Package/Identity/Name |
| publisher | Package/Identity/Publisher (`CN=…`) |
| publisher_display_name | Package/Properties/PublisherDisplayName |
| version | next version, e.g. 1.0.1.0 (last digit stays 0) |

The job builds `pride-social.exe`, writes `AppxManifest.xml` from `msix/AppxManifest.template.xml`,
makes `resources.pri` and packs an **unsigned** MSIX (the Store signs it). Download the
`PRIDE-Social-Network-msix` artifact and upload the `.msix` to the submission's Packages page.

Icons in `msix/Assets` and `icons/` were made from `public/icons/icon-512.png` with
`python3 msix/make_icons.py public/icons/icon-512.png desktop/windows` (run from the repo root).
