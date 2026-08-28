import dns from 'node:dns';
import net from 'node:net';
import fs from 'node:fs';

try {
  if (net.setDefaultAutoSelectFamily) {
    net.setDefaultAutoSelectFamily(false);
  }
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore in environments where network options are not supported
}

export interface Config {
  adapterMode: 'fixture' | 'live';
  bambooHrDomain?: string;
  bambooHrApiKey?: string;
  googleCredentialsPath?: string;
  googleSpreadsheetId?: string;
  googleSheetRange?: string;
}

function loadEnvFile() {
  if (fs.existsSync('.env')) {
    const envContent = fs.readFileSync('.env', 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [key, ...rest] = trimmed.split('=');
        const val = rest.join('=').trim();
        if (process.env[key.trim()] === undefined) {
          process.env[key.trim()] = val;
        }
      }
    }
  }
}

export function getConfig(): Config {
  loadEnvFile();
  const mode = process.env.ADAPTER_MODE === 'live' ? 'live' : 'fixture';

  if (mode === 'live') {
    const bambooHrDomain = process.env.BAMBOOHR_COMPANY_DOMAIN;
    const bambooHrApiKey = process.env.BAMBOOHR_API_KEY;
    let googleCredentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    const googleSpreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    const googleSheetRange = process.env.GOOGLE_SHEET_RANGE;

    if (!bambooHrDomain || !bambooHrApiKey) {
      throw new Error(
        'Live mode needs BAMBOOHR_COMPANY_DOMAIN and BAMBOOHR_API_KEY. Use ADAPTER_MODE=fixture for local runs.'
      );
    }

    if (!googleSpreadsheetId || !googleSheetRange) {
      throw new Error(
        'Live mode needs GOOGLE_APPLICATION_CREDENTIALS, GOOGLE_SPREADSHEET_ID, and GOOGLE_SHEET_RANGE.'
      );
    }

    if (!googleCredentialsPath || !fs.existsSync(googleCredentialsPath)) {
      const candidates = ['service-account-key.json', 'service-account.json', 'credentials.json'];
      const found = candidates.find((file) => fs.existsSync(file));
      if (found) {
        googleCredentialsPath = found;
      } else if (!googleCredentialsPath || !fs.existsSync(googleCredentialsPath)) {
        // Also check if any json in current directory looks like a service account
        const files = fs.readdirSync(process.cwd());
        const jsonMatch = files.find(
          (f) =>
            f.endsWith('.json') &&
            !f.startsWith('package') &&
            !f.startsWith('tsconfig') &&
            !f.startsWith('.prettier')
        );
        if (jsonMatch) {
          googleCredentialsPath = jsonMatch;
        } else {
          throw new Error(
            'Live mode needs a valid GOOGLE_APPLICATION_CREDENTIALS path, GOOGLE_SPREADSHEET_ID, and GOOGLE_SHEET_RANGE.'
          );
        }
      }
    }

    return {
      adapterMode: mode,
      bambooHrDomain,
      bambooHrApiKey,
      googleCredentialsPath,
      googleSpreadsheetId,
      googleSheetRange,
    };
  }

  return { adapterMode: mode };
}
