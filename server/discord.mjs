import { createHash } from 'node:crypto';

const viewChannel = 1n << 10n;

async function discord(path, options = {}) {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) throw Error('Discord bot missing');
  const response = await fetch('https://discord.com/api/v10/' + path, {
    ...options,
    headers: {Authorization: 'Bot ' + token, 'Content-Type': 'application/json'},
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw Error('Discord request failed');
  return response;
}

export async function grantPaymentRole(uid, kind) {
  const {DISCORD_GUILD_ID: guild, DISCORD_PASS_ROLE_ID: pass, DISCORD_SKIN_ROLE_ID: skin, DISCORD_STAFF_ROLE_ID: staff} = process.env;
  const role = new Map([['pass', pass], ['skin', skin]]).get(kind);
  if (!uid || !guild || !role || pass === skin || role === staff || role === guild) {
    throw Error('Invalid payment role');
  }
  await discord(`guilds/${guild}/members/${uid}/roles/${role}`, {method:'PUT'});
}

export function staffOnly(channel, env) {
  const {DISCORD_GUILD_ID: guild, DISCORD_CHARACTER_CHANNEL_ID: channelId, DISCORD_STAFF_ROLE_ID: staff, DISCORD_CLIENT_ID: bot} = env;
  if (!guild || !channelId || !staff || [guild, env.DISCORD_PASS_ROLE_ID, env.DISCORD_SKIN_ROLE_ID].includes(staff)) return false;
  if (channel.id !== channelId || channel.guild_id !== guild || channel.type !== 0) return false;

  const rules = channel.permission_overwrites;
  if (!Array.isArray(rules)) return false;
  const deniesEveryone = rules.some(rule => rule.type === 0 && rule.id === guild && (BigInt(rule.deny) & viewChannel));
  const grantsView = rules.filter(rule => BigInt(rule.allow) & viewChannel);
  return deniesEveryone && grantsView.every(rule =>
    (rule.type === 0 && rule.id === staff) || (rule.type === 1 && rule.id === bot)
  );
}

export async function sendCharacter(application, jobId) {
  const channelId = process.env.DISCORD_CHARACTER_CHANNEL_ID;
  if (!channelId || !application) throw Error('Missing character destination');
  const path = 'channels/' + channelId;
  const channel = await (await discord(path)).json();
  if (!staffOnly(channel, process.env)) throw Error('Character destination is not staff-only');

  const content = [
    'ใบสมัครตัวละคร · ' + application.season_name,
    'ชื่อ IC · ' + application.ic,
    'Discord ของผู้สมัคร · ' + application.discord_name,
    application.character_details,
    'รหัสใบสมัคร · ' + application.id
  ].filter(Boolean).join('\n');
  await discord(path + '/messages', {
    method: 'POST',
    body: JSON.stringify({
      content, allowed_mentions: {parse: []}, flags: 4,
      nonce: createHash('sha256').update(jobId).digest('hex').slice(0,24),
      enforce_nonce: true
    })
  });
}
