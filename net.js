
(function (w) {
    "use strict";

    var STATUS_URL = "./status.json";
    var CACHE    = "bf_site_status_v1";
    var TIMEOUT  = 6000;

    var DEFAULTS = { status: "online", version: "1.0.0", lastUpdate: "", title: "", desc: "" };

    function readCache() {
        try { return JSON.parse(localStorage.getItem(CACHE) || "null"); } catch (e) { return null; }
    }
    function writeCache(d) {
        try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch (e) {}
    }
    function merge(d) {
        var o = {}, k;
        for (k in DEFAULTS) o[k] = DEFAULTS[k];
        if (d && typeof d === "object") for (k in DEFAULTS) if (d[k] != null) o[k] = d[k];
        return o;
    }

    
    var cached = merge(readCache());
    cached.status = "online";
    w.SITE_STATUS = cached;

    function tfetch(url, opts, ms) {
        var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) try { ctrl.abort(); } catch (e) {} }, ms);
        opts = opts || {};
        if (ctrl) opts.signal = ctrl.signal;
        return fetch(url, opts).then(
            function (r) { clearTimeout(timer); return r; },
            function (e) { clearTimeout(timer); throw e; }
        );
    }

    function ping() {
        return tfetch("./net.html?ping=" + Date.now(), { method: "HEAD", cache: "no-store" }, 4000)
            .then(function (r) { return !!r; })
            .catch(function () { return false; });
    }

    function readStatus() {
        var url = STATUS_URL + (STATUS_URL.indexOf("?") === -1 ? "?" : "&") + "t=" + Date.now();
        return tfetch(url, { cache: "no-store", headers: { "Accept": "application/json" } }, TIMEOUT).then(function (r) {
            if (!r.ok) throw new Error("http " + r.status);
            return r.json();
        }).then(function (d) {
            if (d && d.status == null && d.data && typeof d.data === "object") d = d.data; // پاسخ‌های {data:{...}}
            if (!d || typeof d !== "object" || d.status == null) throw new Error("bad-format");
            return d;
        });
    }

    function check() {
        if (navigator.onLine === false) return Promise.resolve({ state: "offline" });

        return readStatus().then(function (d) {
            var data = merge(d);
            w.SITE_STATUS = data;
            writeCache(data);
            return { state: data.status === "maintenance" ? "maintenance" : "online" };
        }).catch(function () {
            return ping().then(function (ok) {
                return { state: ok ? "online" : "offline", fallback: ok };
            });
        });
    }

    w.BFNet = { check: check };
})(window);