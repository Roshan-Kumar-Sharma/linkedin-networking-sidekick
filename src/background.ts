import { ensureInitialized } from "./shared/storage";

chrome.runtime.onInstalled.addListener(() => {
  void ensureInitialized();
});

chrome.runtime.onStartup?.addListener(() => {
  void ensureInitialized();
});
