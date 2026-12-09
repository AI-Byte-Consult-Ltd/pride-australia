// PRIDE Social Network: a thin WebView2 window around https://pride.aibyteconsult.com/
// Pages of the social network open inside the app; every other link opens in the default browser.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{webview::NewWindowResponse, WebviewUrl, WebviewWindowBuilder};
use url::Url;

const START_URL: &str = "https://pride.aibyteconsult.com/";

fn is_internal(url: &Url) -> bool {
    match url.scheme() {
        "https" => matches!(url.host_str(), Some("pride.aibyteconsult.com")),
        // the local bootstrap page and about:blank stay inside
        "tauri" | "about" | "data" | "blob" => true,
        "http" => matches!(url.host_str(), Some("tauri.localhost")),
        _ => false,
    }
}

fn open_external(url: &Url) {
    if matches!(url.scheme(), "https" | "http" | "mailto") {
        let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let start: Url = START_URL.parse().expect("valid start url");
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(start))
                .title("PRIDE Social Network")
                .inner_size(1280.0, 860.0)
                .min_inner_size(400.0, 600.0)
                .center()
                .on_navigation(|url| {
                    if is_internal(url) {
                        true
                    } else {
                        open_external(url);
                        false
                    }
                })
                .on_new_window(|url, _features| {
                    open_external(&url);
                    NewWindowResponse::Deny
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running PRIDE Social Network");
}
