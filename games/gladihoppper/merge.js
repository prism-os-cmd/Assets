
(function () {
  "use strict";

  const defaultConfig = {
    files: [],
    basePath: "",
    debug: true,
  };

  const config = Object.assign(
    {},
    defaultConfig,
    window.fileMergerConfig || {}
  );

  window.mergedFiles = window.mergedFiles || {};

  const mergeStatus = {};
  const mergeProgress = {};

  let loadingDiv;
  let loadingContent;

  function initializeUI() {
    loadingDiv = document.createElement("div");
    loadingDiv.id = "file-merger-loading";

    loadingDiv.style.cssText = `
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at center, #202536 0%, #090b12 75%);
      color: #ffffff;
      font-family: Arial, Helvetica, sans-serif;
      z-index: 10000;
      opacity: 1;
      transition: opacity 0.5s ease;
    `;

    loadingContent = document.createElement("div");
    loadingContent.id = "file-merger-content";

    loadingContent.style.cssText = `
      width: min(440px, calc(100vw - 48px));
      padding: 32px;
      box-sizing: border-box;
      background: rgba(15, 19, 30, 0.96);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 16px;
      box-shadow: 0 20px 80px rgba(0,0,0,0.5);
    `;

    loadingDiv.appendChild(loadingContent);
    document.body.appendChild(loadingDiv);

    updateLoadingDisplay();
  }

  function updateLoadingDisplay() {
    if (!loadingContent) return;

    loadingContent.innerHTML = "";

    const heading = document.createElement("div");
    heading.textContent = "GLADIHOPPERS";
    heading.style.cssText = `
      font-size: 27px;
      font-weight: 900;
      letter-spacing: 4px;
      text-align: center;
      margin-bottom: 8px;
    `;

    const subtitle = document.createElement("div");
    subtitle.textContent = "Preparing game files...";
    subtitle.style.cssText = `
      color: #9da8bd;
      font-size: 13px;
      text-align: center;
      margin-bottom: 30px;
    `;

    loadingContent.appendChild(heading);
    loadingContent.appendChild(subtitle);

    config.files.forEach((file) => {
      const status = mergeStatus[file.name] || "waiting";
      const progress = mergeProgress[file.name] || {
        current: 0,
        total: file.parts,
      };

      const wrapper = document.createElement("div");
      wrapper.style.cssText = "margin-bottom: 22px;";

      const top = document.createElement("div");
      top.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin-bottom: 9px;
        font-size: 12px;
      `;

      const name = document.createElement("span");
      name.textContent = file.name;
      name.style.cssText = `
        color: #dce4f3;
        overflow-wrap: anywhere;
      `;

      const statusText = document.createElement("span");

      let label = "Waiting";
      let color = "#8792a8";
      let percentage = 0;

      if (status === "merging") {
        label = `${progress.current}/${progress.total}`;
        color = "#f5b942";
        percentage = progress.total
          ? (progress.current / progress.total) * 100
          : 0;
      } else if (status === "ready") {
        label = "READY";
        color = "#42d995";
        percentage = 100;
      } else if (status === "failed") {
        label = "FAILED";
        color = "#ff626e";
        percentage = 100;
      }

      statusText.textContent = label;
      statusText.style.cssText = `
        color: ${color};
        font-weight: bold;
        white-space: nowrap;
      `;

      top.appendChild(name);
      top.appendChild(statusText);

      const track = document.createElement("div");
      track.style.cssText = `
        width: 100%;
        height: 6px;
        background: #30384a;
        border-radius: 20px;
        overflow: hidden;
      `;

      const bar = document.createElement("div");
      bar.style.cssText = `
        width: ${percentage}%;
        height: 100%;
        background: ${color};
        border-radius: 20px;
        transition: width 0.25s ease;
      `;

      track.appendChild(bar);
      wrapper.appendChild(top);
      wrapper.appendChild(track);

      loadingContent.appendChild(wrapper);
    });

    const failedFiles = config.files.filter(
      (file) => mergeStatus[file.name] === "failed"
    );

    if (failedFiles.length) {
      const warning = document.createElement("div");
      warning.textContent =
        "Some game files could not be loaded. Check the browser console for details.";

      warning.style.cssText = `
        color: #ff7b85;
        font-size: 12px;
        line-height: 1.5;
        margin-top: 18px;
        padding: 12px;
        background: rgba(255, 80, 90, 0.08);
        border: 1px solid rgba(255, 80, 90, 0.2);
        border-radius: 8px;
      `;

      loadingContent.appendChild(warning);
    }

    const allReady = config.files.length > 0 &&
      config.files.every(
        (file) => mergeStatus[file.name] === "ready"
      );

    if (allReady && !loadingDiv.dataset.finished) {
      loadingDiv.dataset.finished = "true";

      setTimeout(() => {
        if (!loadingDiv) return;

        loadingDiv.style.opacity = "0";

        setTimeout(() => {
          if (loadingDiv) loadingDiv.remove();
        }, 550);
      }, 700);
    }
  }

  function log(...args) {
    if (config.debug) {
      console.log("[FileMerger]", ...args);
    }
  }

  function error(...args) {
    console.error("[FileMerger]", ...args);
  }

  function normalizeUrl(url) {
    try {
      return decodeURIComponent(
        url.toString().split("?")[0]
      );
    } catch (e) {
      return url;
    }
  }

  function urlsMatch(url1, url2) {
    const norm1 = normalizeUrl(url1);
    const norm2 = normalizeUrl(url2);

    if (norm1 === norm2) return true;

    if (norm1.endsWith(norm2) || norm2.endsWith(norm1)) {
      return true;
    }

    return norm1.split("/").pop() === norm2.split("/").pop();
  }

  async function mergeSplitFiles(filePath, numParts) {
    const fileName = filePath.split("/").pop();

    mergeProgress[fileName] = {
      current: 0,
      total: numParts,
    };

    updateLoadingDisplay();

    try {
      const parts = [];

      for (let i = 1; i <= numParts; i++) {
        parts.push(`${filePath}.part${i}`);
      }

      log(`Merging ${filePath} from ${numParts} parts...`);

      const buffers = [];

      for (let i = 0; i < parts.length; i++) {
        const response = await window.originalFetch(parts[i]);

        if (!response.ok) {
          throw new Error(
            `Failed to load ${parts[i]}: HTTP ${response.status}`
          );
        }

        const buffer = await response.arrayBuffer();
        buffers.push(buffer);

        mergeProgress[fileName].current = i + 1;
        updateLoadingDisplay();
      }

      const totalSize = buffers.reduce(
        (sum, buffer) => sum + buffer.byteLength,
        0
      );

      const mergedArray = new Uint8Array(totalSize);
      let offset = 0;

      for (const buffer of buffers) {
        mergedArray.set(new Uint8Array(buffer), offset);
        offset += buffer.byteLength;
      }

      log(
        `${filePath} merged successfully: ` +
        `${(totalSize / 1024 / 1024).toFixed(2)} MB`
      );

      return mergedArray.buffer;
    } catch (err) {
      error(`Failed to merge ${filePath}:`, err);
      throw err;
    }
  }

  function shouldInterceptFile(url) {
    const urlStr = normalizeUrl(url);

    if (urlStr.includes(".part")) return null;

    for (const file of config.files) {
      const fileName = file.name;

      const fullPath = config.basePath
        ? `${config.basePath}${fileName}`
        : fileName;

      if (
        urlsMatch(urlStr, fileName) ||
        urlsMatch(urlStr, fullPath) ||
        urlsMatch(urlStr, fileName + ".br") ||
        urlsMatch(urlStr, fullPath + ".br")
      ) {
        return fileName;
      }
    }

    return null;
  }

  function getMergedFile(filename) {
    if (window.mergedFiles[filename]) {
      return window.mergedFiles[filename];
    }

    for (const [key, value] of Object.entries(window.mergedFiles)) {
      if (urlsMatch(key, filename)) {
        return value;
      }
    }

    return null;
  }

  if (!window.originalFetch) {
    window.originalFetch = window.fetch;
  }

  window.fetch = function (url, ...args) {
    const filename = shouldInterceptFile(url);

    if (filename) {
      log("Intercepting fetch for:", filename);

      return new Promise((resolve, reject) => {
        const maxWait = 60000;
        const startTime = Date.now();

        const check = setInterval(() => {
          const buffer = getMergedFile(filename);

          if (buffer) {
            clearInterval(check);

            const contentType = filename.endsWith(".wasm")
              ? "application/wasm"
              : "application/octet-stream";

            resolve(
              new Response(buffer, {
                status: 200,
                statusText: "OK",
                headers: {
                  "Content-Type": contentType,
                  "Content-Length": buffer.byteLength.toString(),
                },
              })
            );
          } else if (mergeStatus[filename] === "failed") {
            clearInterval(check);
            reject(new Error(`Merge failed for ${filename}`));
          } else if (Date.now() - startTime > maxWait) {
            clearInterval(check);
            reject(new Error(`Timeout waiting for ${filename}`));
          }
        }, 100);
      });
    }

    return window.originalFetch.call(this, url, ...args);
  };

  if (!window.OriginalXMLHttpRequest) {
    window.OriginalXMLHttpRequest = window.XMLHttpRequest;
  }

  window.XMLHttpRequest = function (options) {
    const xhr = new window.OriginalXMLHttpRequest(options);

    const originalOpen = xhr.open;
    const originalSend = xhr.send;

    let requestUrl = "";

    xhr.open = function (method, url, ...args) {
      requestUrl = url;
      return originalOpen.call(this, method, url, ...args);
    };

    xhr.send = function (...args) {
      const filename = shouldInterceptFile(requestUrl);

      if (filename) {
        log("Intercepting XHR for:", filename);

        let completed = false;

        const dispatch = (type, event) => {
          if (typeof xhr.dispatchEvent === "function") {
            xhr.dispatchEvent(event);
          } else if (typeof xhr[`on${type}`] === "function") {
            xhr[`on${type}`](event);
          }
        };

        const makeProgressEvent = (type, buffer) => {
          const size = buffer ? buffer.byteLength : 0;

          if (typeof ProgressEvent === "function") {
            return new ProgressEvent(type, {
              lengthComputable: true,
              loaded: size,
              total: size,
            });
          }

          const event = new Event(type);

          Object.defineProperties(event, {
            lengthComputable: { value: true },
            loaded: { value: size },
            total: { value: size },
          });

          return event;
        };

        const finishSuccess = (buffer) => {
          if (completed) return;
          completed = true;

          try {
            Object.defineProperties(xhr, {
              status: {
                configurable: true,
                value: 200,
              },
              statusText: {
                configurable: true,
                value: "OK",
              },
              response: {
                configurable: true,
                value: buffer,
              },
              responseType: {
                configurable: true,
                value: "arraybuffer",
              },
              responseURL: {
                configurable: true,
                value: String(requestUrl),
              },
              readyState: {
                configurable: true,
                value: 4,
              },
            });
          } catch (err) {
            error("Could not prepare intercepted XHR:", err);
          }

          setTimeout(() => {
            dispatch("readystatechange", new Event("readystatechange"));

            dispatch(
              "progress",
              makeProgressEvent("progress", buffer)
            );

            dispatch("load", makeProgressEvent("load", buffer));
            dispatch("loadend", makeProgressEvent("loadend", buffer));
          }, 1);
        };

        const finishFailure = (message) => {
          if (completed) return;
          completed = true;

          error(message);

          setTimeout(() => {
            dispatch("error", new Event("error"));
            dispatch("loadend", new Event("loadend"));
          }, 1);
        };

        const waitForMerge = () => {
          const buffer = getMergedFile(filename);

          if (buffer) {
            finishSuccess(buffer);
          } else if (mergeStatus[filename] === "failed") {
            finishFailure(`Merge failed for ${filename}`);
          } else {
            setTimeout(waitForMerge, 100);
          }
        };

        waitForMerge();
        return;
      }

      return originalSend.call(this, ...args);
    };

    return xhr;
  };

  async function autoMergeFiles() {
    if (!config.files.length) return;

    updateLoadingDisplay();

    const promises = config.files.map((file) => {
      const fullPath = config.basePath
        ? `${config.basePath}${file.name}`
        : file.name;

      mergeStatus[file.name] = "merging";
      updateLoadingDisplay();

      return mergeSplitFiles(fullPath, file.parts)
        .then((buffer) => {
          window.mergedFiles[file.name] = buffer;
          window.mergedFiles[fullPath] = buffer;

          mergeStatus[file.name] = "ready";
          updateLoadingDisplay();
        })
        .catch((err) => {
          mergeStatus[file.name] = "failed";
          updateLoadingDisplay();
          error(err);
        });
    });

    await Promise.all(promises);
  }

  function init() {
    if (document.body) {
      initializeUI();
      autoMergeFiles();
    } else if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        initializeUI();
        autoMergeFiles();
      });
    } else {
      setTimeout(init, 10);
    }
  }

  init();
})();
