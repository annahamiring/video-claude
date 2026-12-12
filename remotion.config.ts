import { Config } from "@remotion/cli/config";

// Lossless PNG frames -> high quality H.264 (keeps the #00FF00 key colour clean).
Config.setVideoImageFormat("png");
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setCrf(12);
Config.setX264Preset("slow");
Config.setColorSpace("bt709");
Config.setConcurrency(4);
Config.setOverwriteOutput(true);

// Use the system-installed Chromium headless shell when present (offline-friendly).
import { existsSync } from "fs";
const LOCAL_SHELL = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
if (existsSync(LOCAL_SHELL)) {
  Config.setBrowserExecutable(LOCAL_SHELL);
}
