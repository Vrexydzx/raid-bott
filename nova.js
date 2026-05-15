const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  Events,
  PermissionFlagsBits
} = require("discord.js");

// =====================
// CONFIG
// =====================
const TOKEN = process.env.TOKEN;
const CLIENT_ID = "1504170748485308527";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMessages
  ]
});

// =====================
// MULTI-SERVER RAID STATE
// =====================
const raidStates = new Map();

function getRaidState(guildId) {
  if (!raidStates.has(guildId)) {
    raidStates.set(guildId, {
      active: false,
      startTime: null,
      data: null,
      channelId: null
    });
  }
  return raidStates.get(guildId);
}

// =====================
// COMMANDS
// =====================
const commands = [
  new SlashCommandBuilder()
    .setName("raid")
    .setDescription("NovaGalaxy Raid System")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(s =>
      s.setName("setchannel")
        .setDescription("Set raid channel")
        .addChannelOption(opt =>
          opt.setName("channel")
            .setDescription("Select raid channel")
            .setRequired(true)
        )
    )
    .addSubcommand(s => s.setName("start").setDescription("Start raid setup"))
    .addSubcommand(s => s.setName("end").setDescription("End raid"))
].map(c => c.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

async function registerCommands() {
  try {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log("✅ Commands registered");
  } catch (error) {
    console.error("❌ Registration Error:", error);
  }
}

// =====================
// EMBED GENERATORS
// =====================
function startEmbed(data, icon = "attachment://novagalaxy.webp", image = "attachment://purple_line_fixed.gif") {
  const deployLink = data.deploy.startsWith("http") ? data.deploy : "https://" + data.deploy;

  return new EmbedBuilder()
    .setColor("#6d28d9")
    .setAuthor({ name: "NOVAGALAXY RAID SYSTEM", iconURL: icon })
    .setTitle("⚡ RAID STARTED")
    .setDescription(
      `# 🚨 NEW RAID SESSION\n\n> ${data.message}\n\n━━━━━━━━━━━━━━━━━━\n\n⚔️ **Difficulty**\n\`${data.difficulty}\`\n\n🎯 **Targets**\n\`${data.targets}\`\n\n🚀 **Deploy**\n[Join Raid](${deployLink})\n\n━━━━━━━━━━━━━━━━━━\n\n🟢 STATUS: ACTIVE`
    )
    .setThumbnail(icon)
    .setImage(image)
    .setFooter({ text: "Made By Vrex • NovaGalaxy" })
    .setTimestamp();
}

function endEmbed(data, duration) {
  return new EmbedBuilder()
    .setColor("#1e1b4b")
    .setAuthor({ name: "NOVAGALAXY RAID SYSTEM", iconURL: "attachment://novagalaxy.webp" })
    .setTitle("🛑 RAID ENDED")
    .setDescription(
      `# ⚠️ RAID SESSION CLOSED\n\nAll raid operations have been completed.\n\n━━━━━━━━━━━━━━━━━━\n\n⚔️ **Difficulty**\n\`${data?.difficulty || "N/A"}\`\n\n🎯 **Targets**\n\`${data?.targets || "N/A"}\`\n\n⏱ **Duration**\n\`${duration}\`\n\n━━━━━━━━━━━━━━━━━━\n\n🔴 STATUS: OFFLINE`
    )
    .setThumbnail("attachment://novagalaxy.webp")
    .setImage("attachment://purple_line_fixed.gif")
    .setFooter({ text: "Made By Vrex • NovaGalaxy" })
    .setTimestamp();
}

// =====================
// READY EVENT
// =====================
client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);
  client.user.setPresence({
    activities: [{ name: "/raid", type: 0 }],
    status: "dnd"
  });
  await registerCommands();
});

// =====================
// INTERACTIONS
// =====================
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.guild) return;
  const state = getRaidState(interaction.guild.id);

  if (interaction.isChatInputCommand()) {
    const sub = interaction.options.getSubcommand();

    if (sub === "setchannel") {
      const channel = interaction.options.getChannel("channel");
      state.channelId = channel.id;
      return interaction.reply({ content: `✅ Raid channel set to <#${channel.id}>`, flags: 64 });
    }

    if (sub === "start") {
      if (!state.channelId) return interaction.reply({ content: "❌ Set channel first: `/raid setchannel`", flags: 64 });
      if (state.active) return interaction.reply({ content: "❌ Raid already active.", flags: 64 });

      const modal = new ModalBuilder().setCustomId("raid_form").setTitle("Create Raid");
      modal.addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("message").setLabel("Raid Message").setStyle(TextInputStyle.Paragraph)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("deploy").setLabel("Deploy Link").setStyle(TextInputStyle.Short)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("difficulty").setLabel("Difficulty").setStyle(TextInputStyle.Short)),
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("targets").setLabel("Targets").setStyle(TextInputStyle.Short))
      );
      return interaction.showModal(modal);
    }

    if (sub === "end") {
      if (!state.active) return interaction.reply({ content: "❌ No active raid.", flags: 64 });
      
      state.active = false;
      const durationMs = Date.now() - state.startTime;
      const final = `${Math.floor(durationMs / 60000)}:${Math.floor((durationMs % 60000) / 1000).toString().padStart(2, "0")}`;

      const channel = interaction.guild.channels.cache.get(state.channelId);
      if (channel) {
        try {
          await channel.send({
            embeds: [endEmbed(state.data, final)],
            files: ["./novagalaxy.webp", "./purple_line_fixed.gif"]
          });
        } catch (err) { console.error(err); }
      }
      return interaction.reply({ content: "✅ Raid ended successfully.", flags: 64 });
    }
  }

  // MODAL SUBMIT
  if (interaction.isModalSubmit() && interaction.customId === "raid_form") {
    const data = {
      message: interaction.fields.getTextInputValue("message"),
      deploy: interaction.fields.getTextInputValue("deploy"),
      difficulty: interaction.fields.getTextInputValue("difficulty"),
      targets: interaction.fields.getTextInputValue("targets")
    };

    state.active = true;
    state.startTime = Date.now();
    state.data = data;

    await interaction.reply({ content: "✅ Raid started successfully.", flags: 64 });

    const channel = interaction.guild.channels.cache.get(state.channelId);
    if (channel) {
      try {
        const msg = await channel.send({
          embeds: [startEmbed(data)],
          files: ["./novagalaxy.webp", "./purple_line_fixed.gif"]
        });

        // استخراج روابط الصور بعد الرفع لضمان ظهورها بالخاص
        const iconURL = msg.embeds[0].author.iconURL;
        const imageURL = msg.embeds[0].image.url;

        const roleId = "1450580377855856712";
        const role = interaction.guild.roles.cache.get(roleId);

        if (role) {
          await interaction.guild.members.fetch(); // تحديث قائمة الأعضاء
          role.members.forEach(async member => {
            if (member.user.bot) return;
            try {
              await member.send({
                content: `## 🚨 Hello ${member.user}\nYou have been invited to join the raid.`,
                embeds: [startEmbed(data, iconURL, imageURL)]
              });
            } catch {
              console.log(`Couldn't DM ${member.user.tag}`);
            }
          });
        }
      } catch (err) { console.error(err); }
    }
  }
});

client.login(TOKEN);
