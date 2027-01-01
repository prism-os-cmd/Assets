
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
  const mergeErrors = {};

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
      background: #101116;
      color: #f2f2f5;
      font-family: Arial, sans-serif;
      z-index: 10000;
      text-align: center;
      padding: 20px;
      box-sizing: border-box;
      opacity: 1;
    `;

    loadingContent = document.createElement("div");
    loadingContent.id = "file-merger-content";

    loadingContent.style.cssText = `
      width: 100%;
      max-width: 420px;
      padding: 30px;
      box-sizing: border-box;
      background: #191b23;
      border: 1px solid #30323e;
      border-radius: 14px;
      box-shadow: 0 15px 50px rgba(0,0,0,0.4);
    `;

    loadingDiv.appendChild(loadingContent);
    document.body.appendChild(loadingDiv);
  }

  function updateLoadingDisplay() {
    if (!loadingContent) return;

    loadingContent.innerHTML = "";

    const title = document.createElement("div");
    title.textContent = "GLADIHOPPERS";
    title.style.cssText = `
      font-size: 24px;
      font-weight: bold;
      letter-spacing: 3px;
      margin-bottom: 8px;
    `;

    const subtitle = document.createElement("div");
    subtitle.textContent = "Preparing game files...";
    subtitle.style.cssText = `
      color: #9295a5;
      font-size: 13px;
      margin-bottom: 28px;
    `;

    loadingContent.append(title, subtitle);

    config.files.forEach((file) => {
      const status = mergeStatus[file.name] || "waiting";

      const progress = mergeProgress[file.name] || {
        current: 0,
        total: file.parts,
      };

      const section = document.createElement("div");

      section.style.cssText = `
        text-align: left;
        margin: 18px 0;
      `;

      const name = document.createElement("div");
      name.textContent = file.name;

      name.style.cssText = `
        font-size: 12px;
        color: #c5c6d0;
        margin-bottom: 8px;
        overflow-wrap: anywhere;
      `;

      const statusLine = document.createElement("div");

      statusLine.style.cssText = `
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        margin-bottom: 7px;
      `;

      const statusText = document.createElement("span");
      const progressText = document.createElement("span");

      let color = "#9295a5";

      if (status === "merging") {
        statusText.textContent = "Downloading and merging";
        color = "#e8ad55";
      } else if (status === "ready") {
        statusText.textContent = "Ready";
        color = "#65d69a";
      } else if (status === "failed") {
        statusText.textContent = "Failed";
        color = "#ff6969";
      } else {
        statusText.textContent = "Waiting...";
      }

      statusText.style.color = color;

      progressText.textContent =
        `${progress.current}/${progress.total}`;

      progressText.style.color = "#9295a5";

      statusLine.append(statusText, progressText);

      const barBackground = document.createElement("div");

      barBackground.style.cssText = `
        width: 100%;
        height: 5px;
        background: #30323e;
        border-radius: 10px;
        overflow: hidden;
      `;

      const bar = document.createElement("div");

      const percentage = progress.total
        ? (progress.current / progress.total) * 100
        : 0;

      bar.style.cssText = `
        width: ${status === "ready" ? 100 : percentage}%;
        height: 100%;
        background: ${color};
        border-radius: 10px;
        transition: width 0.25s ease;
      `;

      barBackground.appendChild(bar);

      section.append(name, statusLine, barBackground);

      if (status === "failed" && mergeErrors[file.name]) {
        const errorMessage = document.createElement("div");

        errorMessage.textContent = mergeErrors[file.name];

        errorMessage.style.cssText = `
          color: #ff8585;
          font-size: 11px;
          margin-top: 8px;
          overflow-wrap: anywhere;
        `;

        section.appendChild(errorMessage);
      }

      loadingContent.appendChild(section);
    });

    const failed = config.files.some(
      (file) => mergeStatus[file.name] === "failed"
    );

    const allReady =
      config.files.length > 0 &&
      config.files.every(
        (file) => mergeStatus[file.name] === "ready"
      );

    if (failed) {
      const message = document.createElement("div");

      message.textContent =
        "Something went wrong while preparing the game.";

      message.style.cssText = `
        color: #ff8585;
        font-size: 12px;
        margin-top: 24px;
      `;

      loadingContent.appendChild(message);

    } else if (allReady) {
      const message = document.createElement("div");

      message.textContent =
        "All files ready. Starting game...";

      message.style.cssText = `
        color: #65d69a;
        font-size: 12px;
        margin-top: 24px;
      `;

      loadingContent.appendChild(message);

      if (!loadingDiv.dataset.dismissScheduled) {
        loadingDiv.dataset.dismissScheduled = "true";

        setTimeout(() => {
          loadingDiv.style.transition = "opacity 0.5s";
          loadingDiv.style.opacity = "0";

          setTimeout(() => {
            if (loadingDiv) loadingDiv.remove();
          }, 500);

        }, 1000);
      }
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

    if (
      norm1.endsWith(norm2) ||
      norm2.endsWith(norm1)
    ) {
      return true;
    }

    return (
      norm1.split("/").pop() ===
      norm2.split("/").pop()
    );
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

      log(
        `Merging ${filePath} from ${numParts} parts...`
      );

      const buffers = [];

      for (let i = 0; i < parts.length; i++) {
        const response = await window.originalFetch(parts[i]);

        if (!response.ok) {
          if (
            response.status === 403 ||
            response.status === 404
          ) {
            throw new Error(
              `Part missing: ${parts[i]}`
            );
          }

          throw new Error(
            `Failed to load file part: ${parts[i]} (HTTP ${response.status})`
          );
        }

        const buffer = await response.arrayBuffer();

        buffers.push(buffer);

        mergeProgress[fileName].current = i + 1;

        updateLoadingDisplay();
      }

      const totalSize = buffers.reduce(
        (sum, buf) => sum + buf.byteLength,
        0
      );

      const mergedArray = new Uint8Array(totalSize);

      let offset = 0;

      for (const buffer of buffers) {
        mergedArray.set(
          new Uint8Array(buffer),
          offset
        );

        offset += buffer.byteLength;
      }

      log(
        `${filePath} done: ${(totalSize / 1024 / 1024).toFixed(2)} MB`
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

    for (const [key, value] of Object.entries(
      window.mergedFiles
    )) {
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

          } else if (
            mergeStatus[filename] === "failed"
          ) {
            clearInterval(check);

            reject(
              new Error(`Merge failed for ${filename}`)
            );

          } else if (
            Date.now() - startTime > maxWait
          ) {
            clearInterval(check);

            reject(
              new Error(`Timeout waiting for ${filename}`)
            );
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

      return originalOpen.call(
        this,
        method,
        url,
        ...args
      );
    };

    xhr.send = function (...args) {
      const filename = shouldInterceptFile(requestUrl);

      if (filename) {
        log("Intercepting XHR for:", filename);

        const waitForMerge = () => {
          const buffer = getMergedFile(filename);

          if (buffer) {
            Object.defineProperties(xhr, {
              status: { value: 200 },
              statusText: { value: "OK" },
              response: { value: buffer },
              responseType: { value: "arraybuffer" },
              readyState: { value: 4 },
            });

setTimeout(() => {
  if (xhr.onreadystatechange) {
    xhr.onreadystatechange();
  }

  if (xhr.onload) {
    xhr.onload({
      type: "load",
      target: xhr,
      lengthComputable: true,
      loaded: buffer.byteLength,
      total: buffer.byteLength,
    });
  }
}, 1);

          } else if (
            mergeStatus[filename] === "failed"
          ) {
            if (xhr.onerror) {
              xhr.onerror(new Error("Merge Failed"));
            }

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

    try {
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

            mergeErrors[file.name] =
              err.message || "Unknown error";

            updateLoadingDisplay();

            error(err);
          });
      });

      await Promise.all(promises);

    } catch (e) {
      error(e);
    }
  }

  function init() {
    if (document.body) {
      initializeUI();
      autoMergeFiles();

    } else if (
      document.readyState === "loading"
    ) {
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          initializeUI();
          autoMergeFiles();
        }
      );

    } else {
      setTimeout(init, 10);
    }
  }

  init();

})();