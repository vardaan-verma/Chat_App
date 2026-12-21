"use server";

import { config } from "@/config";
import { createHealthResponse } from "@/types/response-types";
import { handleActionError } from "@/lib/utils/utils";

export async function checkDB() {
  try {
    const res = await fetch(`${config.chatApiUrl}/api/v1/health`, {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Backend health returned ${res.status}`);
    }
    const body = (await res.json()) as { database?: string };
    if (body.database !== "connected") {
      throw new Error("Backend database is not connected");
    }

    return createHealthResponse(
      "ok",
      "Backend API and Neon PostgreSQL connection are healthy.",
    );
  } catch (error) {
    const errorMessage = handleActionError(error, "Database connection failed");
    console.error("Database health check failed:", errorMessage);

    return createHealthResponse("error", errorMessage);
  }
}

export async function checkEnvironment() {
  try {
    if (!config.chatApiUrl) {
      return createHealthResponse(
        "error",
        "Missing NEXT_PUBLIC_CHAT_API_URL configuration",
      );
    }

    return createHealthResponse(
      "ok",
      "All required frontend environment variables are configured",
    );
  } catch (error) {
    const errorMessage = handleActionError(error, "Environment check failed");
    console.error("Environment health check failed:", errorMessage);

    return createHealthResponse("error", errorMessage);
  }
}

export async function checkSystemHealth() {
  try {
    const [dbHealth, envHealth] = await Promise.allSettled([
      checkDB(),
      checkEnvironment(),
    ]);

    const results = {
      database:
        dbHealth.status === "fulfilled"
          ? dbHealth.value
          : { status: "error", message: "DB check failed" },
      environment:
        envHealth.status === "fulfilled"
          ? envHealth.value
          : { status: "error", message: "Env check failed" },
    };

    const allHealthy = Object.values(results).every(
      (result) => result.status === "ok",
    );

    return {
      status: allHealthy ? "ok" : "error",
      message: allHealthy
        ? "All systems operational"
        : "Some systems have issues",
      details: results,
    };
  } catch (error) {
    console.error("System health check failed:", error);
    return {
      status: "error",
      message: "System health check failed",
    };
  }
}
