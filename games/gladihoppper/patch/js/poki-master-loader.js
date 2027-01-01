"use strict";

var scripts = document.getElementsByTagName("script"),
    scriptUrl = scripts[scripts.length - 1].src,
    root = scriptUrl.split("master-loader.js")[0],
    loaders = {
        unity: "unity.js",
        "unity-beta": "unity-beta.js",
        "unity-2020": "unity-2020.js"
    };

if (window.location.href.indexOf("pokiForceLocalLoader") !== -1) {
    loaders.unity = "/unity/dist/unity.js";
    loaders["unity-beta"] = "/unity-beta/dist/unity-beta.js";
    loaders["unity-2020"] = "/unity-2020/dist/unity-2020.js";
    root = "/loaders";
}

if (!window.config) {
    throw Error("window.config not found");
}

var loader = loaders[window.config.loader];

if (!loader) {
    throw Error('Loader "' + window.config.loader + '" not found');
}

if (!window.config.unityWebglLoaderUrl) {
    var versionSplit = window.config.unityVersion
        ? window.config.unityVersion.split(".")
        : [];

    var year = versionSplit[0],
        minor = versionSplit[1];

    switch (year) {
        case "2019":
            window.config.unityWebglLoaderUrl =
                minor === "1"
                    ? "patch/js/UnityLoader.2019.1.js"
                    : "patch/js/UnityLoader.2019.2.js";
            break;

        default:
            window.config.unityWebglLoaderUrl = "patch/js/UnityLoader.js";
    }
}

// Load Unity directly without loading the Poki SDK.
var unityScript = document.createElement("script");

unityScript.src = root + loader;

unityScript.onerror = function () {
    console.error("Failed to load Unity loader:", unityScript.src);
};

document.body.appendChild(unityScript);