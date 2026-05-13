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

// =====================
// CLIENT
// =====================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages
  ]
});

// =====================
// RAID STATE
// =====================
let raidState = {
  active: false,
  startTime: null,
  data: null,
  channelId: null
};

// =====================
// COMMANDS
// =====================
const commands = [
  new SlashCommandBuilder()
    .setName("raid")
    .setDescription("NovaGalaxy Raid System")
    .setDefaultMemberPermissions(
      PermissionFlagsBits.ManageGuild
    )

    .addSubcommand(s =>
      s.setName("setchannel")
        .setDescription("Set raid channel")
        .addChannelOption(opt =>
          opt.setName("channel")
            .setDescription("Select raid channel")
            .setRequired(true)
        )
    )

    .addSubcommand(s =>
      s.setName("start")
        .setDescription("Start raid setup")
    )

    .addSubcommand(s =>
      s.setName("end")
        .setDescription("End raid")
    )

].map(c => c.toJSON());

const rest = new REST({
  version: "10"
}).setToken(TOKEN);

async function registerCommands() {

  await rest.put(
    Routes.applicationCommands(CLIENT_ID),
    {
      body: commands
    }
  );

  console.log("✅ Commands registered");
}

// =====================
// MODAL
// =====================
function raidModal() {

  const modal = new ModalBuilder()
    .setCustomId("raid_form")
    .setTitle("Create Raid");

  const message = new TextInputBuilder()
    .setCustomId("message")
    .setLabel("Raid Message")
    .setStyle(TextInputStyle.Paragraph);

  const deploy = new TextInputBuilder()
    .setCustomId("deploy")
    .setLabel("Deploy Link")
    .setStyle(TextInputStyle.Short);

  const difficulty = new TextInputBuilder()
    .setCustomId("difficulty")
    .setLabel("Difficulty")
    .setStyle(TextInputStyle.Short);

  const targets = new TextInputBuilder()
    .setCustomId("targets")
    .setLabel("Targets")
    .setStyle(TextInputStyle.Short);

  return modal.addComponents(
    new ActionRowBuilder().addComponents(message),
    new ActionRowBuilder().addComponents(deploy),
    new ActionRowBuilder().addComponents(difficulty),
    new ActionRowBuilder().addComponents(targets)
  );
}

// =====================
// START EMBED
// =====================
function startEmbed(data) {

  const deployLink =
    data.deploy.startsWith("http")
      ? data.deploy
      : "https://" + data.deploy;

  return new EmbedBuilder()

    .setColor("#6d28d9")

    .setAuthor({
      name: "NOVAGALAXY RAID SYSTEM",
      iconURL: "attachment://novagalaxy.webp"
    })

    .setTitle("⚡ RAID STARTED")

    .setDescription(
`# 🚨 NEW RAID SESSION

> ${data.message}

━━━━━━━━━━━━━━━━━━

⚔️ **Difficulty**
\`${data.difficulty}\`

🎯 **Targets**
\`${data.targets}\`

🚀 **Deploy**
[Join Raid](${deployLink})

━━━━━━━━━━━━━━━━━━

🟢 STATUS: ACTIVE`
    )

    .setThumbnail(
      "attachment://novagalaxy.webp"
    )

    .setImage(
      "attachment://purple_line_fixed.gif"
    )

    .setFooter({
      text: "Made By Vrex • NovaGalaxy"
    })

    .setTimestamp();
}

// =====================
// END EMBED
// =====================
function endEmbed(data, duration) {

  return new EmbedBuilder()

    .setColor("#1e1b4b")

    .setAuthor({
      name: "NOVAGALAXY RAID SYSTEM",
      iconURL: "attachment://novagalaxy.webp"
    })

    .setTitle("🛑 RAID ENDED")

    .setDescription(
`# ⚠️ RAID SESSION CLOSED

All raid operations have been completed.

━━━━━━━━━━━━━━━━━━

⚔️ **Difficulty**
\`${data?.difficulty || "N/A"}\`

🎯 **Targets**
\`${data?.targets || "N/A"}\`

⏱ **Duration**
\`${duration}\`

━━━━━━━━━━━━━━━━━━

🔴 STATUS: OFFLINE`
    )

    .setThumbnail(
      "attachment://novagalaxy.webp"
    )

    .setImage(
      "attachment://purple_line_fixed.gif"
    )

    .setFooter({
      text: "Made By Vrex • NovaGalaxy"
    })

    .setTimestamp();
}

// =====================
// READY
// =====================
client.once("clientReady", async () => {

  console.log(
    `Logged in as ${client.user.tag}`
  );

  client.user.setPresence({
    activities: [
      {
        name: "/raid",
        type: 0
      }
    ],
    status: "dnd"
  });

  await registerCommands();
});

// =====================
// INTERACTIONS
// =====================
client.on(
  Events.InteractionCreate,
  async (interaction) => {

    if (
      interaction.isChatInputCommand()
    ) {

      const sub =
        interaction.options.getSubcommand();

      // =====================
      // SET CHANNEL
      // =====================
      if (sub === "setchannel") {

        const channel =
          interaction.options.getChannel(
            "channel"
          );

        raidState.channelId =
          channel.id;

        return interaction.reply({
          content:
            `✅ Raid channel set to <#${channel.id}>`,
          flags: 64
        });
      }

      // =====================
      // START
      // =====================
      if (sub === "start") {

        if (!raidState.channelId) {

          return interaction.reply({
            content:
              "❌ Please set raid channel first using /raid setchannel",
            flags: 64
          });
        }

        if (raidState.active) {

          return interaction.reply({
            content:
              "❌ A raid is already active.",
            flags: 64
          });
        }

        return interaction.showModal(
          raidModal()
        );
      }

      // =====================
      // END
      // =====================
      if (sub === "end") {

        if (!raidState.active) {

          return interaction.reply({
            content:
              "❌ No active raid found.",
            flags: 64
          });
        }

        raidState.active = false;

        const durationMs =
          Date.now() -
          raidState.startTime;

        const sec =
          Math.floor(durationMs / 1000);

        const min =
          Math.floor(sec / 60);

        const final =
          `${min}:${(sec % 60)
            .toString()
            .padStart(2, "0")}`;

        const channel =
          interaction.guild.channels.cache.get(
            raidState.channelId
          );

        if (channel) {

          try {

            await channel.send({

              embeds: [
                endEmbed(
                  raidState.data,
                  final
                )
              ],

              files: [
                "./novagalaxy.webp",
                "./purple_line_fixed.gif"
              ]
            });

          } catch (err) {

            console.log(err);
          }
        }

        return interaction.reply({
          content:
            "✅ Raid ended successfully.",
          flags: 64
        });
      }
    }

    // =====================
    // MODAL SUBMIT
    // =====================
    if (
      interaction.isModalSubmit()
      &&
      interaction.customId ===
      "raid_form"
    ) {

      const data = {

        message:
          interaction.fields.getTextInputValue(
            "message"
          ),

        deploy:
          interaction.fields.getTextInputValue(
            "deploy"
          ),

        difficulty:
          interaction.fields.getTextInputValue(
            "difficulty"
          ),

        targets:
          interaction.fields.getTextInputValue(
            "targets"
          )
      };

      raidState.active = true;

      raidState.startTime =
        Date.now();

      raidState.data = data;

      await interaction.reply({
        content:
          "✅ Raid started successfully.",
        flags: 64
      });

      const channel =
        interaction.guild.channels.cache.get(
          raidState.channelId
        );

      if (channel) {

        try {

          await channel.send({

            embeds: [
              startEmbed(data)
            ],

            files: [
              "./novagalaxy.webp",
              "./purple_line_fixed.gif"
            ]
          });

          // SEND DM TO ROLE MEMBERS
          const roleId =
            "1450580377855856712";

          const role =
            interaction.guild.roles.cache.get(
              roleId
            );

          if (role) {

            role.members.forEach(
              async member => {

                if (member.user.bot)
                  return;

                try {

                  await member.send({

                    content:
`## 🚨 Hello ${member.user}

You have been invited to join the raid.`,

                    embeds: [
                      startEmbed(data)
                    ],

                    files: [
                      "./novagalaxy.webp",
                      "./purple_line_fixed.gif"
                    ]
                  });

                } catch {

                  console.log(
                    `Couldn't DM ${member.user.tag}`
                  );
                }
              }
            );
          }

        } catch (err) {

          console.log(err);
        }
      }
    }
  }
);

// =====================
// LOGIN
// =====================
client.login(TOKEN);