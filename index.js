const TelegramBotModule = require('node-telegram-bot-api');
const TelegramBot = TelegramBotModule.default || TelegramBotModule;

// Bot tokeni
const token = '8668021445:AAEDeOELOivHRY-_UInpbh3coe8VWSq8lno';
const bot = new TelegramBot(token, { polling: true });

// Admin Telegram ID (Sizning ID ingiz)
const ADMIN_ID = 6222544109;

// Ma'lumotlarni saqlash
let bookings = [];
const allUsers = new Set();
const userState = {};

// 1. Mashina turlari
const CAR_TYPES = [
    { id: 'sedan', name: '🚗 Yengil mashina (Sedan / Hetchbek)' },
    { id: 'suv', name: '🚘 Krossover / Jip' },
    { id: 'van', name: '🚐 Mikroavtobus / Miniven' }
];

// 2. Xizmatlar va narxlar
const SERVICES = [
    { id: 'express', name: '🧼 Ekspress yuvish', price: '30,000 so\'m' },
    { id: 'kuzov', name: '🧽 Kuzov + Saloni', price: '50,000 so\'m' },
    { id: 'complex', name: '✨ Kompleks (Kuzov + Salon + Bagaj + Vosk)', price: '80,000 so\'m' },
    { id: 'chem', name: '🪑 Ximchistka (Salon tozalash)', price: '250,000 so\'m' }
];

// 3. Vaqtlar (30 minutlik oraliqda)
const AVAILABLE_TIMES = [
    "08:00", "08:30", "09:00", "09:30",
    "10:00", "10:30", "11:00", "11:30",
    "12:00", "12:30", "14:00", "14:30",
    "15:00", "15:30", "16:00", "16:30",
    "17:00", "17:30", "18:00", "18:30"
];

// Sanalarni olish
function getDates() {
    const dates = [];
    const today = new Date();
    for (let i = 0; i < 3; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        dates.push(`${day}.${month}`);
    }
    return dates;
}

// 1. /start buyrug'i
bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    allUsers.add(chatId);
    userState[chatId] = { step: 'NAME' };

    bot.sendMessage(
        chatId,
        `🚗 **Avtomoyka navbat botiga xush kelibsiz!**\n\nIltimos, navbat olish uchun **ismingizni** kiriting:`,
        { parse_mode: 'Markdown' }
    );
});

// 2. /admin buyrug'i - Tugmalar bilan o'chirish imkoniyati
bot.onText(/\/admin/, (msg) => {
    const chatId = msg.chat.id;

    if (Number(chatId) !== Number(ADMIN_ID)) {
        return bot.sendMessage(chatId, "⛔ Sizda admin huquqi yo'q!");
    }

    if (bookings.length === 0) {
        return bot.sendMessage(chatId, "📋 Hozircha hech qanday navbat yo'q.");
    }

    bot.sendMessage(chatId, "🚗 **Avtomoykadagi aktiv navbatlar:**\n\nYuvib bo'lingan mashina ostidagi **'✅ Yuvib bo'lindi'** tugmasini bosing:", { parse_mode: 'Markdown' });

    // Har bir navbat uchun alohida tugmali xabar chiqarish
    bookings.forEach((b, idx) => {
        const text = `**${idx + 1}. ${b.name}** (${b.phone})\n🚙 Mashina: ${b.carType}\n🛠 Xizmat: ${b.service}\n📅 Sana: ${b.date} | ⏰ Vaqt: ${b.time} | 🧽 ${b.box}`;
        
        bot.sendMessage(chatId, text, {
            parse_mode: 'Markdown',
            reply_markup: {
                inline_keyboard: [
                    [{ text: "✅ Yuvib bo'lindi (O'chirish)", callback_data: `done_${b.bookingId}` }]
                ]
            }
        });
    });
});

// 3. /stats - Admin statistikasi
bot.onText(/\/stats/, (msg) => {
    const chatId = msg.chat.id;
    if (Number(chatId) !== Number(ADMIN_ID)) return;

    bot.sendMessage(
        chatId,
        `📊 **Statistika:**\n\n👥 Jami bot foydalanuvchilari: **${allUsers.size} ta**\n🚗 Aktiv navbatlar: **${bookings.length} ta**`,
        { parse_mode: 'Markdown' }
    );
});

// 4. /send - Ommaviy xabar
bot.onText(/\/send (.+)/, (msg, match) => {
    const chatId = msg.chat.id;
    if (Number(chatId) !== Number(ADMIN_ID)) return;

    const text = match[1];
    allUsers.forEach((userId) => {
        bot.sendMessage(userId, `📢 **Avtomoykadan xabar:**\n\n${text}`, { parse_mode: 'Markdown' }).catch(() => {});
    });

    bot.sendMessage(chatId, `✅ Xabar ${allUsers.size} ta foydalanuvchiga yuborilmoqda...`);
});

// 5. /mybooking - Mijoz o'z navbatini ko'rishi va bekor qilishi
bot.onText(/\/mybooking/, (msg) => {
    const chatId = msg.chat.id;
    const userBookings = bookings.filter(b => b.id === chatId);

    if (userBookings.length === 0) {
        return bot.sendMessage(chatId, "Sizda aktiv navbatlar yo'q.");
    }

    let text = "📌 **Sizning navbatlaringiz:**\n\n";
    const keyboard = [];

    userBookings.forEach((b, index) => {
        text += `${index + 1}. ${b.carType} | ${b.service}\n   📅 Sana: **${b.date}** | Vaqt: **${b.time}** | Boks: **${b.box}**\n\n`;
        keyboard.push([{ text: `❌ Bekor qilish (${b.date} - ${b.time})`, callback_data: `cancel_${b.bookingId}` }]);
    });

    bot.sendMessage(chatId, text, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard }
    });
});

// Matnli xabarlarni tutish
bot.on('message', (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!text || text.startsWith('/')) return;
    const state = userState[chatId];
    if (!state) return;

    if (state.step === 'NAME') {
        state.name = text;
        state.step = 'PHONE';

        bot.sendMessage(chatId, "Rahmat! Telefon raqamingizni kiriting yoki pastdagi tugmani bosing:", {
            parse_mode: 'Markdown',
            reply_markup: {
                keyboard: [[{ text: "📱 Telefon raqamni yuborish", request_contact: true }]],
                resize_keyboard: true,
                one_time_keyboard: true
            }
        });
    } else if (state.step === 'PHONE' && !msg.contact) {
        state.phone = text;
        showCarTypes(chatId);
    }
});

bot.on('contact', (msg) => {
    const chatId = msg.chat.id;
    const state = userState[chatId];
    if (state && state.step === 'PHONE') {
        state.phone = msg.contact.phone_number;
        showCarTypes(chatId);
    }
});

function showCarTypes(chatId) {
    userState[chatId].step = 'SELECT_CAR';
    const keyboard = CAR_TYPES.map(c => [{ text: c.name, callback_data: `car_${c.id}` }]);

    bot.sendMessage(chatId, "🚘 Mashinangiz turini tanlang:", {
        parse_mode: 'Markdown',
        reply_markup: { remove_keyboard: true, inline_keyboard: keyboard }
    });
}

function showServices(chatId, messageId) {
    userState[chatId].step = 'SELECT_SERVICE';
    const keyboard = SERVICES.map(s => [{ text: `${s.name} - ${s.price}`, callback_data: `srv_${s.id}` }]);

    bot.editMessageText("🧼 Kerakli **xizmat turini** tanlang:", {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard }
    });
}

function showDates(chatId, messageId) {
    userState[chatId].step = 'SELECT_DATE';
    const dates = getDates();
    const keyboard = dates.map(d => [{ text: `📅 ${d}`, callback_data: `date_${d}` }]);

    bot.editMessageText("Qaysi **kunga** navbat olmoqchisiz?", {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard }
    });
}

function showBoxes(chatId, messageId) {
    const keyboard = [
        [
            { text: "🧽 1-Boks", callback_data: "box_1" },
            { text: "🧽 2-Boks", callback_data: "box_2" },
            { text: "🧽 3-Boks", callback_data: "box_3" }
        ]
    ];

    bot.editMessageText("Iltimos, **moyka boksini** tanlang:", {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard }
    });
}

// Inline tugmalar bosilganda
bot.on('callback_query', (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;
    const state = userState[chatId];

    if (data === 'disabled') {
        return bot.answerCallbackQuery(query.id, { text: "❌ Bu vaqt allaqachon band!", show_alert: true });
    }

    if (data.startsWith('car_')) {
        const carId = data.replace('car_', '');
        const selectedCar = CAR_TYPES.find(c => c.id === carId);
        if (state) state.carType = selectedCar.name;
        showServices(chatId, query.message.message_id);
    }

    if (data.startsWith('srv_')) {
        const srvId = data.replace('srv_', '');
        const selectedSrv = SERVICES.find(s => s.id === srvId);
        if (state) state.service = `${selectedSrv.name} (${selectedSrv.price})`;
        showDates(chatId, query.message.message_id);
    }

    if (data.startsWith('date_')) {
        const selectedDate = data.split('_')[1];
        if (state) state.date = selectedDate;
        showBoxes(chatId, query.message.message_id);
    }

    if (data.startsWith('box_')) {
        const boxNum = data.split('_')[1];
        if (state) state.box = `${boxNum}-Boks`;
        showAvailableTimes(chatId, query.message.message_id, state.date, boxNum);
    }

    if (data.startsWith('time_')) {
        const [, date, boxNum, time] = data.split('_');
        const boxName = `${boxNum}-Boks`;

        const isBooked = bookings.some(b => b.date === date && b.box === boxName && b.time === time);

        if (isBooked) {
            return bot.answerCallbackQuery(query.id, { text: "❌ Kechirasiz, bu vaqt band qilingan!", show_alert: true });
        }

        if (state) {
            const newBooking = {
                bookingId: Date.now().toString(), // Unikal ID
                id: chatId,
                name: state.name,
                phone: state.phone,
                carType: state.carType,
                service: state.service,
                date: date,
                box: boxName,
                time: time
            };

            bookings.push(newBooking);

            bot.editMessageText(
                `✅ **Navbatingiz muvaffaqiyatli qabul qilindi!**\n\n👤 **Ism:** ${newBooking.name}\n📞 **Tel:** ${newBooking.phone}\n🚙 **Mashina:** ${newBooking.carType}\n🛠 **Xizmat:** ${newBooking.service}\n📅 **Sana:** ${newBooking.date}\n🧽 **Boks:** ${newBooking.box}\n⏰ **Vaqt:** ${newBooking.time}\n\nO'z vaqtida kelishingizni so'raymiz! /mybooking orqali navbatingizni ko'rishingiz mumkin.`,
                { chat_id: chatId, message_id: query.message.message_id, parse_mode: 'Markdown' }
            );

            // Adminga bildirishnoma
            bot.sendMessage(
                ADMIN_ID,
                `🚨 **Yangi avtomoyka navbati!**\n\n👤 ${newBooking.name}\n📞 ${newBooking.phone}\n🚙 ${newBooking.carType}\n🛠 ${newBooking.service}\n📅 Sana: ${newBooking.date}\n🧽 ${newBooking.box}\n⏰ Vaqt: ${newBooking.time}`,
                { parse_mode: 'Markdown' }
            ).catch(() => {});

            delete userState[chatId];
        }
    }

    // ADMIN TUGMASI: Mashinani yuvib bo'lgach o'chirish
    if (data.startsWith('done_')) {
        const bookingId = data.split('_')[1];
        const bookingIndex = bookings.findIndex(b => b.bookingId === bookingId);

        if (bookingIndex !== -1) {
            const item = bookings[bookingIndex];

            // Mijozga xabar yuborish
            bot.sendMessage(
                item.id,
                `✨ **Mashinangiz yuvib bo'lindi!**\n\n🚙 Mashina: ${item.carType}\n🧽 Boks: ${item.box}\n\nKelib olib ketishingiz mumkin. Xizmatimizdan foydalanganingiz uchun rahmat! 🧼`,
                { parse_mode: 'Markdown' }
            ).catch(() => {});

            // Navbatni ro'yxatdan o'chirish
            bookings.splice(bookingIndex, 1);

            bot.editMessageText(`✅ **Mashina yuvildi va navbat ro'yxatdan o'chirildi!**\n\n👤 ${item.name} (${item.phone})\n📅 ${item.date} | ⏰ ${item.time}`, {
                chat_id: chatId,
                message_id: query.message.message_id,
                parse_mode: 'Markdown'
            });
        }
    }

    // Mijoz tomonidan navbatni bekor qilish
    if (data.startsWith('cancel_')) {
        const bookingId = data.split('_')[1];
        const index = bookings.findIndex(b => b.bookingId === bookingId);

        if (index !== -1) {
            const item = bookings[index];
            bookings.splice(index, 1);

            bot.editMessageText("🗑 Navbatingiz muvaffaqiyatli bekor qilindi.", {
                chat_id: chatId,
                message_id: query.message.message_id
            });

            bot.sendMessage(ADMIN_ID, `⚠️ **Navbat mijoz tomonidan bekor qilindi:**\n👤 ${item.name}\n📅 ${item.date} | ⏰ ${item.time} | 🧽 ${item.box}`, { parse_mode: 'Markdown' });
        }
    }

    bot.answerCallbackQuery(query.id);
});

function showAvailableTimes(chatId, messageId, date, boxNum) {
    const boxName = `${boxNum}-Boks`;
    
    const bookedTimes = bookings
        .filter(b => b.date === date && b.box === boxName)
        .map(b => b.time);

    const keyboard = [];
    let row = [];

    AVAILABLE_TIMES.forEach((time, index) => {
        const isBooked = bookedTimes.includes(time);

        row.push({
            text: isBooked ? `❌ ${time}` : `⏰ ${time}`,
            callback_data: isBooked ? 'disabled' : `time_${date}_${boxNum}_${time}`
        });

        if (row.length === 3 || index === AVAILABLE_TIMES.length - 1) {
            keyboard.push(row);
            row = [];
        }
    });

    bot.editMessageText(`📅 **${date}** | 🧽 **${boxName}** uchun vaqt tanlang:`, {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard }
    });
}