import { Client, GatewayIntentBits, Routes, SlashCommandBuilder, REST } from "discord.js";
import { DisTube } from "distube";
import { SpotifyPlugin } from "@distube/spotify";
import { SoundCloudPlugin } from "@distube/soundcloud";
import dotenv from "dotenv";
import express from "express";

dotenv.config();

// --- Keepalive for free hosting ---
const app = express();
app.get("/", (req, res) => res.send("Music Bot Running"));
app.listen(3000, () => console.log("Keepalive server active"));

// --- Discord Client ---
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// --- DisTube Player ---
const distube = new DisTube(client, {
  leaveOnStop: false,
  leaveOnFinish: false,
  leaveOnEmpty: false,
  plugins: [
    new SpotifyPlugin(),
    new SoundCloudPlugin()
  ]
});

// --- Slash Commands ---
const commands = [
  new SlashCommandBuilder().setName("play")
    .setDescription("Play a song")
    .addStringOption(option =>
      option.setName("query").setDescription("Song name or URL").setRequired(true)),

  new SlashCommandBuilder().setName("stop").setDescription("Stop music"),
  new SlashCommandBuilder().setName("skip").setDescription("Skip song"),
  new SlashCommandBuilder().setName("queue").setDescription("Show queue"),
  new SlashCommandBuilder().setName("np").setDescription("Now playing"),
  new SlashCommandBuilder().setName("pause").setDescription("Pause music"),
  new SlashCommandBuilder().setName("resume").setDescription("Resume music")
].map(cmd => cmd.toJSON());

// Register Commands
const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);
(async () => {
  await rest.put(Routes.applicationCommands("YOUR_BOT_CLIENT_ID"), { body: commands });
  console.log("Slash commands loaded!");
})();

// --- Command Handler ---
client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;

  if (commandName === "play") {
    const query = interaction.options.getString("query");
    const vc = interaction.member.voice.channel;

    if (!vc) return interaction.reply("Join a voice channel first!");

    await interaction.reply(`🎵 Searching: **${query}**...`);
    distube.play(vc, query, { textChannel: interaction.channel });

  } else if (commandName === "stop") {
    distube.stop(interaction);
    interaction.reply("⛔ Stopped the music");

  } else if (commandName === "skip") {
    distube.skip(interaction);
    interaction.reply("⏭️ Skipped");

  } else if (commandName === "queue") {
    const queue = distube.getQueue(interaction);
    if (!queue) return interaction.reply("❌ No songs in queue");

    interaction.reply("🎶 Queue:
" + queue.songs.map((s, i) => `${i+1}. ${s.name}`).join("\n"));

  } else if (commandName === "np") {
    const queue = distube.getQueue(interaction);
    if (!queue) return interaction.reply("❌ Nothing playing");

    interaction.reply(`🎧 Now Playing: **${queue.songs[0].name}**`);

  } else if (commandName === "pause") {
    distube.pause(interaction);
    interaction.reply("⏸️ Paused");

  } else if (commandName === "resume") {
    distube.resume(interaction);
    interaction.reply("▶️ Resumed");
  }
});

// --- DisTube Events ---
distube.on("playSong", (queue, song) => {
  queue.textChannel.send(`🎶 Playing: **${song.name}**`);
});

distube.on("addSong", (queue, song) => {
  queue.textChannel.send(`➕ Added: **${song.name}**`);
});

// Anti-crash
process.on("unhandledRejection", console.error);
process.on("uncaughtException", console.error);

client.login(process.env.TOKEN);
