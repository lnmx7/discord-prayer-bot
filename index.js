require('dotenv').config();
const { Client, EmbedBuilder, Events, GatewayIntentBits, REST, Routes, SlashCommandBuilder } = require('discord.js');

const PRAYERS = [
  ['Fajr', 'الفجر'],
  ['Dhuhr', 'الظهر'],
  ['Asr', 'العصر'],
  ['Maghrib', 'المغرب'],
  ['Isha', 'العشاء'],
];

const commands = [
  new SlashCommandBuilder()
    .setName('prayer')
    .setDescription('مواقيت الصلاة لمدينة')
    .addStringOption((o) => o.setName('city').setDescription('المدينة بالإنجليزي، مثل Riyadh').setMaxLength(60).setRequired(true))
    .addStringOption((o) => o.setName('country').setDescription('الدولة بالإنجليزي، مثل Saudi Arabia').setMaxLength(60).setRequired(true)),
].map((c) => c.toJSON());

async function fetchTimings(city, country) {
  const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=4`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200 || !json.data) throw new Error('not found');
  return json.data;
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (c) => {
  console.log(`Logged in as ${c.user.tag}`);
  const rest = new REST().setToken(process.env.DISCORD_TOKEN);
  const route = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
    : Routes.applicationCommands(process.env.CLIENT_ID);
  await rest.put(route, { body: commands });
  console.log('Slash commands registered');
});

client.on(Events.InteractionCreate, async (i) => {
  if (!i.isChatInputCommand() || i.commandName !== 'prayer') return;
  const city = i.options.getString('city', true).trim();
  const country = i.options.getString('country', true).trim();
  await i.deferReply();
  try {
    const data = await fetchTimings(city, country);
    const embed = new EmbedBuilder()
      .setTitle(`مواقيت الصلاة: ${city}، ${country}`)
      .setDescription(`التاريخ: ${data.date?.readable ?? '-'}`)
      .setColor(0x5865f2)
      .addFields(PRAYERS.map(([key, label]) => ({
        name: label,
        value: String(data.timings?.[key] ?? '-').split(' ')[0],
        inline: true,
      })));
    await i.editReply({ embeds: [embed] });
  } catch (err) {
    console.error('Prayer lookup failed:', err.message);
    await i.editReply('ما قدرت أجيب المواقيت، تأكد من اسم المدينة والدولة بالإنجليزي.');
  }
});

if (!process.env.DISCORD_TOKEN) throw new Error('ضع DISCORD_TOKEN في ملف .env');
client.login(process.env.DISCORD_TOKEN);
