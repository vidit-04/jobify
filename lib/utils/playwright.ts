import { chromium } from "playwright";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const humanDelay = async () => {
  const ms = 1000 + Math.floor(Math.random() * 2000);
  await sleep(ms);
};

type AssistApplyInput = {
  applyUrl: string;
  fullName: string;
  email: string;
  phone?: string;
  resumePath?: string;
};

export async function runAssistApply(input: AssistApplyInput) {
  const browser = await chromium.launch({ headless: false, slowMo: 1000 });
  const page = await browser.newPage();
  const filled: string[] = [];
  const skipped: string[] = [];
  const errors: string[] = [];

  try {
    await page.goto(input.applyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await humanDelay();

    // Safety: stop if captcha is detected.
    const captchaLike = page.locator(
      "text=/captcha/i, iframe[src*='captcha'], iframe[title*='captcha' i], [id*='captcha' i], [class*='captcha' i]",
    );
    if ((await captchaLike.count()) > 0) {
      return {
        success: false,
        message: "CAPTCHA detected. Stopping safely. Please complete manually.",
        filled,
        skipped,
        errors: [...errors, "CAPTCHA detected"],
      };
    }

    // Best-effort, conservative autofill. Stops without loops or aggressive retries.
    const nameField = page.locator("input[name*=name i], input[id*=name i]").first();
    if ((await nameField.count()) > 0) {
      await nameField.fill(input.fullName);
      await humanDelay();
      filled.push("name");
    } else {
      skipped.push("name");
    }

    const emailField = page.locator("input[type='email'], input[name*=email i]").first();
    if ((await emailField.count()) > 0) {
      await emailField.fill(input.email);
      await humanDelay();
      filled.push("email");
    } else {
      skipped.push("email");
    }

    if (input.phone) {
      const phoneField = page
        .locator("input[type='tel'], input[name*=phone i], input[id*=phone i]")
        .first();
      if ((await phoneField.count()) > 0) {
        await phoneField.fill(input.phone);
        await humanDelay();
        filled.push("phone");
      } else {
        skipped.push("phone");
      }
    }

    if (input.resumePath) {
      const uploadField = page
        .locator("input[type='file'][accept*='pdf'], input[type='file']")
        .first();
      if ((await uploadField.count()) > 0) {
        await uploadField.setInputFiles(input.resumePath);
        await humanDelay();
        filled.push("resume_upload");
      } else {
        skipped.push("resume_upload");
      }
    }

    if (filled.length === 0) {
      return {
        success: false,
        message: "Unknown UI: no supported fields detected. Stopped safely.",
        filled,
        skipped,
        errors: [...errors, "Unknown form fields"],
      };
    }

    return {
      success: true,
      message:
        "Assist Apply completed basic autofill. Review fields manually before submitting.",
      filled,
      skipped,
      errors,
    };
  } catch (error) {
    return {
      success: false,
      message:
        "Assist Apply stopped safely due to an unsupported/complex flow. Continue manually.",
      filled,
      skipped,
      errors: [...errors, error instanceof Error ? error.message : "Unknown error"],
    };
  } finally {
    // Keep browser open briefly so user can take over.
    await sleep(3000);
    await browser.close();
  }
}
