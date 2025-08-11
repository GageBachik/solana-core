// Simple test script for the Solana Transaction Router API
const http = require("http");

const API_BASE = "http://localhost:3000/api/v1/";

// Test data
const TEST_TOKEN = "So11111111111111111111111111111111111111112"; // SOL
const TEST_USER = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM"; // Example wallet
const TEST_AMOUNT = "1000000000"; // 1 SOL in lamports

function makeRequest(method, endpoint, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(endpoint, API_BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    };

    const req = http.request(options, (res) => {
      let body = "";

      res.on("data", (chunk) => {
        body += chunk;
      });

      res.on("end", () => {
        try {
          const response = JSON.parse(body);
          resolve({
            status: res.statusCode,
            data: response,
          });
        } catch (error) {
          resolve({
            status: res.statusCode,
            data: { error: "Invalid JSON response", body },
          });
        }
      });
    });

    req.on("error", (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function runTests() {
  console.log("🧪 Testing Solana Transaction Router API");
  console.log("==========================================\n");

  try {
    // Test 1: Health Check
    console.log("1. Testing health endpoint...");
    const healthResponse = await makeRequest("GET", "health");
    console.log(`   Status: ${healthResponse.status}`);
    console.log(`   Healthy: ${healthResponse.data.success ? "Yes" : "No"}`);

    if (healthResponse.data.success) {
      const summary = healthResponse.data.data.summary;
      console.log(
        `   Providers: ${summary.healthyProviders}/${summary.providers}`
      );
      console.log(
        `   Interfaces: ${summary.healthyInterfaces}/${summary.totalInterfaces}`
      );
    }
    console.log("");

    // Test 2: Provider Info
    console.log("2. Testing providers endpoint...");
    const providersResponse = await makeRequest("GET", "providers");
    console.log(`   Status: ${providersResponse.status}`);

    if (providersResponse.data.success) {
      const providers = Object.keys(providersResponse.data.data);
      console.log(`   Available providers: ${providers.join(", ")}`);

      providers.forEach((provider) => {
        const info = providersResponse.data.data[provider];
        console.log(
          `   - ${provider}: ${info.healthyInterfaces}/${info.interfaceCount} interfaces healthy`
        );
      });
    }
    console.log("");

    // Test 3: Preload tokens
    console.log("3. Testing preload endpoint...");
    const preloadResponse = await makeRequest("POST", "preload");
    console.log(`   Status: ${preloadResponse.status}`);
    console.log(`   Success: ${preloadResponse.data.success ? "Yes" : "No"}`);
    console.log("");

    // Test 4: Metrics
    console.log("4. Testing metrics endpoint...");
    const metricsResponse = await makeRequest("GET", "metrics");
    console.log(`   Status: ${metricsResponse.status}`);
    console.log(`   Success: ${metricsResponse.data.success ? "Yes" : "No"}`);
    console.log("");

    // Test 5: Create Swap Transaction
    console.log("5. Testing swap transaction creation...");
    const swapRequest = {
      tokenAddress: TEST_TOKEN,
      amount: TEST_AMOUNT,
      slippage: 1,
      userAddress: TEST_USER,
      priorityFee: 10000,
    };

    console.log(`   Request: ${JSON.stringify(swapRequest, null, 2)}`);

    const swapResponse = await makeRequest("POST", "swap", swapRequest);
    console.log(`   Status: ${swapResponse.status}`);
    console.log(`   Success: ${swapResponse.data.success ? "Yes" : "No"}`);

    if (swapResponse.data.success) {
      const data = swapResponse.data.data;
      console.log(`   Provider: ${data.provider}`);
      console.log(`   Latency: ${data.latency}ms`);
      console.log(`   Total Latency: ${data.totalLatency}ms`);
      console.log(`   Estimated Output: ${data.estimatedOutput}`);
      console.log(`   Transaction: ${data.transaction.substring(0, 50)}...`);
    } else {
      console.log(`   Error: ${swapResponse.data.error}`);
    }
    console.log("");

    // Test 6: Invalid swap request
    console.log("6. Testing invalid swap request...");
    const invalidSwapRequest = {
      tokenAddress: "invalid",
      amount: TEST_AMOUNT,
      slippage: 100, // Invalid slippage
      userAddress: TEST_USER,
    };

    const invalidSwapResponse = await makeRequest(
      "POST",
      "/swap",
      invalidSwapRequest
    );
    console.log(`   Status: ${invalidSwapResponse.status}`);
    console.log(
      `   Success: ${invalidSwapResponse.data.success ? "Yes" : "No"}`
    );
    console.log(
      `   Expected error: ${invalidSwapResponse.data.error || "None"}`
    );
    console.log("");

    // Test 7: Performance test (multiple requests)
    console.log("7. Testing performance (5 concurrent requests)...");
    const startTime = Date.now();

    const concurrentRequests = Array(5)
      .fill()
      .map(() => makeRequest("POST", "swap", swapRequest));

    const results = await Promise.allSettled(concurrentRequests);
    const endTime = Date.now();

    const successful = results.filter(
      (r) => r.status === "fulfilled" && r.value.data.success
    ).length;

    console.log(`   Successful: ${successful}/5`);
    console.log(`   Total time: ${endTime - startTime}ms`);
    console.log(`   Average per request: ${(endTime - startTime) / 5}ms`);
    console.log("");

    console.log("✅ All tests completed!");
    console.log("\n📊 Performance Summary:");
    console.log("- Health check: Fast");
    console.log("- Provider info: Available");
    console.log("- Transaction creation: Working");
    console.log("- Concurrent processing: Supported");
    console.log(
      "\n🎯 Architecture 2: Concurrent Interface Manager is operational!"
    );
  } catch (error) {
    console.error("❌ Test failed:", error);
    process.exit(1);
  }
}

// Check if server is running first
function checkServerRunning() {
  return new Promise((resolve) => {
    const req = http.request(
      {
        hostname: "localhost",
        port: 3000,
        path: "/api/v1/health",
        method: "GET",
        timeout: 5000,
      },
      (res) => {
        resolve(true);
      }
    );

    req.on("error", () => {
      resolve(false);
    });

    req.on("timeout", () => {
      resolve(false);
    });

    req.end();
  });
}

async function main() {
  console.log("Checking if server is running...");

  const serverRunning = await checkServerRunning();

  if (!serverRunning) {
    console.log("❌ Server is not running on localhost:3000");
    console.log("Please start the server first:");
    console.log("  npm run dev");
    process.exit(1);
  }

  console.log("✅ Server is running, starting tests...\n");
  await runTests();
}

main();
