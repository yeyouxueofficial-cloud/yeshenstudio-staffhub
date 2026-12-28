// Per-request observability helpers. These WeakMaps never persist across requests
// and do not participate in authorization decisions.
export const requestActorIds = new WeakMap();
export const requestMetrics = new WeakMap();

export function scheduleBackgroundWrite(ctx, promise, label) {
  const task = Promise.resolve(promise).catch(error => {
    console.error(label + ":", error?.message || error);
  });
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(task);
    return null;
  }
  // Node tests have no Worker execution context; await writes for deterministic tests.
  return task;
}

export function monotonicNow() {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function measureD1(metrics, statementCount, operation) {
  metrics.d1Calls += 1;
  metrics.d1Statements += statementCount;
  const startedAt = monotonicNow();
  const finish = () => {
    metrics.d1Ms += Math.max(0, monotonicNow() - startedAt);
  };
  try {
    const result = operation();
    if (result && typeof result.then === "function") {
      metrics.d1Pending += 1;
      return result.finally(() => {
        finish();
        metrics.d1Pending -= 1;
      });
    }
    finish();
    return result;
  } catch (error) {
    finish();
    throw error;
  }
}

// Measure only this request's D1 round trips; never retain SQL or user data.
export function instrumentD1(database, metrics) {
  const nativeStatements = new WeakMap();
  const wrapStatement = statement => {
    const wrapped = {
      bind(...args) {
        return wrapStatement(statement.bind(...args));
      },
      first(...args) {
        return measureD1(metrics, 1, () => statement.first(...args));
      },
      all(...args) {
        return measureD1(metrics, 1, () => statement.all(...args));
      },
      run(...args) {
        return measureD1(metrics, 1, () => statement.run(...args));
      }
    };
    nativeStatements.set(wrapped, statement);
    return wrapped;
  };

  return {
    prepare(...args) {
      return wrapStatement(database.prepare(...args));
    },
    batch(statements) {
      const native = statements.map(statement => nativeStatements.get(statement) || statement);
      return measureD1(metrics, native.length, () => database.batch(native));
    }
  };
}

export function withSecurityHeaders(response, request) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; style-src-elem 'self'; img-src 'self' data: https://cdn.discordapp.com; connect-src 'self' https://discord.com; form-action 'self' https://discord.com; base-uri 'self'; object-src 'none'; frame-ancestors 'none'");
  if (new URL(request.url).protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
  const metrics = requestMetrics.get(request);
  if (metrics) {
    const appMs = Math.max(0, monotonicNow() - metrics.startedAt).toFixed(1);
    const d1Ms = Math.max(0, metrics.d1Ms).toFixed(1);
    const pending = metrics.d1Pending ? `; ${metrics.d1Pending} pending` : "";
    headers.set("Server-Timing", `app;dur=${appMs}, d1;dur=${d1Ms};desc="${metrics.d1Calls} calls/${metrics.d1Statements} statements${pending}"`);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
