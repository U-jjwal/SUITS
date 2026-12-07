const crypto = require("node:crypto");
const { getDatabase, nextId } = require("./index");

/**
 * Generate a salted scrypt password hash for seeded accounts.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return {
    passwordHash: hash.toString("hex"),
    passwordSalt: salt.toString("hex"),
  };
}

const PORTRAITS = [
  "/assets/lawyers/ananya.svg",
  "/assets/lawyers/rohan.svg",
  "/assets/lawyers/meera.svg",
  "/assets/lawyers/vikram.svg",
  "/assets/lawyers/priya.svg",
  "/assets/lawyers/arjun.svg",
];

// 20 diverse & overlapping verified advocates: lawyer1@gmail.com .. lawyer20@gmail.com (password: suits)
const LAWYER_SPECS = [
  ["Adv. Ananya Sharma", "Property Law", "New Delhi", "D/1842/2015", 10, 1200, 4.9, 48, ["English", "Hindi"], 0],
  ["Adv. Rohan Kulkarni", "Employment & Labour Law", "Mumbai", "MAH/3910/2013", 12, 1500, 4.8, 62, ["English", "Hindi", "Marathi"], 1],
  ["Adv. Meera Nair", "Family Law", "Bengaluru", "K/728/2016", 9, 1000, 4.9, 54, ["English", "Hindi", "Malayalam"], 2],
  ["Adv. Vikramaditya Rao", "Cyber & Financial Fraud", "Hyderabad", "TS/2091/2014", 11, 1400, 4.7, 39, ["English", "Hindi", "Telugu"], 3],
  ["Adv. Priya Deshmukh", "Consumer Protection", "Pune", "MAH/5104/2018", 7, 799, 4.8, 31, ["English", "Hindi", "Marathi"], 4],
  ["Adv. Arjun Malhotra", "Criminal Defense", "Chandigarh", "P/1129/2012", 13, 1800, 4.9, 71, ["English", "Hindi", "Punjabi"], 5],
  ["Adv. Kavita Iyer", "Corporate & Startup Law", "Bengaluru", "KAR/4412/2015", 10, 2000, 4.9, 44, ["English", "Tamil", "Hindi"], 0],
  ["Adv. Siddharth Verma", "Property Law", "Gurugram", "D/3108/2017", 8, 1100, 4.7, 29, ["English", "Hindi"], 1],
  ["Adv. Nandini Chatterjee", "Family Law", "Kolkata", "WB/1984/2014", 11, 1250, 4.8, 52, ["English", "Bengali", "Hindi"], 2],
  ["Adv. Aditya Singhania", "Taxation & GST", "Mumbai", "MAH/2741/2011", 14, 2200, 4.9, 67, ["English", "Hindi", "Gujarati"], 3],
  ["Adv. Sneha Kapoor", "Employment & Labour Law", "Noida", "UP/6120/2018", 7, 950, 4.8, 25, ["English", "Hindi"], 4],
  ["Adv. Rajeshwar Menon", "Criminal Defense", "Kochi", "KL/912/2010", 15, 1900, 4.9, 83, ["English", "Malayalam", "Hindi"], 5],
  ["Adv. Tanvi Joshi", "Cyber & Financial Fraud", "Pune", "MAH/7182/2019", 6, 1150, 4.7, 21, ["English", "Hindi", "Marathi"], 0],
  ["Adv. Harshvardhan Patel", "Corporate & Startup Law", "Ahmedabad", "GJ/3319/2016", 9, 1600, 4.8, 37, ["English", "Gujarati", "Hindi"], 1],
  ["Adv. Divya Krishnan", "Consumer Protection", "Chennai", "TN/2580/2017", 8, 899, 4.8, 34, ["English", "Tamil", "Hindi"], 2],
  ["Adv. Karanveer Gill", "Property Law", "Jaipur", "RJ/4021/2015", 10, 1050, 4.7, 28, ["English", "Hindi", "Punjabi"], 3],
  ["Adv. Ishita Banerjee", "Family Law", "New Delhi", "D/4912/2018", 7, 1100, 4.9, 41, ["English", "Hindi", "Bengali"], 4],
  ["Adv. Manish Tiwari", "Criminal Defense", "Lucknow", "UP/2190/2013", 12, 1300, 4.8, 58, ["English", "Hindi"], 5],
  ["Adv. Pooja Hegde", "Employment & Labour Law", "Bengaluru", "KAR/5890/2019", 6, 999, 4.7, 19, ["English", "Kannada", "Hindi"], 0],
  ["Adv. Devendra Saxena", "Taxation & GST", "New Delhi", "D/1560/2012", 13, 1750, 4.9, 64, ["English", "Hindi"], 1],
];

const AREA_BIOS = {
  "Property Law":
    "Real estate due diligence, RERA delayed-possession recovery, landlord-tenant notices, and ancestral partition deeds.",
  "Employment & Labour Law":
    "Wrongful termination, unpaid salary/gratuity recovery, ESOP disputes, and POSH workplace compliance.",
  "Family Law":
    "Structured mutual-consent divorce, child custody parenting plans, maintenance, and family mediation.",
  "Cyber & Financial Fraud":
    "Cyber-cell bank account lien removal, UPI fraud recovery petitions, digital evidence, and IT Act defense.",
  "Consumer Protection":
    "Consumer Commission complaints for insurance claim rejections, defective products, and builder/airline refunds.",
  "Criminal Defense":
    "Anticipatory bail, High Court FIR quashing petitions, police notices (BNSS), and Section 138 cheque bounce defense.",
  "Corporate & Startup Law":
    "Founders' agreements, SaaS & vendor contracts, fundraising compliance, and commercial arbitration.",
  "Taxation & GST":
    "GST show-cause notice replies, income-tax scrutiny appeals, TDS compliance, and business tax structuring.",
};

const AREA_CASES = {
  "Property Law": [
    {
      title: "Delayed Possession RERA Recovery",
      year: "2024",
      summary: "Represented homebuyers in a stalled residential tower seeking statutory interest and refund.",
      outcome: "Full principal refunded with 10.5% statutory interest within 7 months.",
    },
    {
      title: "Title Verification & Mutation Clearance",
      year: "2023",
      summary: "Resolved a 12-year revenue mutation discrepancy prior to commercial property transfer.",
      outcome: "Clean encumbrance-free title certificate issued.",
    },
  ],
  "Employment & Labour Law": [
    {
      title: "Wrongful Termination & Severance Settlement",
      year: "2024",
      summary: "Represented a senior manager terminated without notice pay or variable bonus.",
      outcome: "Recovered 6 months severance plus full gratuity and relieving letter.",
    },
  ],
  "Family Law": [
    {
      title: "Mutual Consent Decree & Custody Schedule",
      year: "2024",
      summary: "Mediated cross-city parenting schedule and maintenance settlement for both spouses.",
      outcome: "Amicable decree granted with cooling-off period waived.",
    },
  ],
  "Cyber & Financial Fraud": [
    {
      title: "De-Freezing of Lien-Marked Business Account",
      year: "2024",
      summary: "Filed representation and court application for a freelancer whose account was frozen over an indirect P2P transfer.",
      outcome: "Account unfrozen within 3 weeks with zero criminal liability.",
    },
  ],
  "Consumer Protection": [
    {
      title: "Health Insurance Claim Repudiation Overturned",
      year: "2024",
      summary: "Challenged an arbitrary pre-existing condition rejection before the District Consumer Commission.",
      outcome: "Full ₹4.8L claim awarded along with ₹35,000 compensation.",
    },
  ],
  "Criminal Defense": [
    {
      title: "High Court Quashing of Commercial FIR",
      year: "2024",
      summary: "Demonstrated that a civil supply dispute was improperly framed as a criminal complaint.",
      outcome: "FIR quashed in entirety by the High Court.",
    },
  ],
  "Corporate & Startup Law": [
    {
      title: "Seed Round SHA & IP Assignment Restructuring",
      year: "2024",
      summary: "Structured founder vesting, IP transfer, and investor SHA for a SaaS startup.",
      outcome: "Closed ₹6 Cr seed round with clean cap table.",
    },
  ],
  "Taxation & GST": [
    {
      title: "GST Input Tax Credit Demand Dropped",
      year: "2024",
      summary: "Replied to Section 73 DRC-01 show-cause notice with reconciled GSTR-2B records.",
      outcome: "Demand dropped in entirety at adjudication stage.",
    },
  ],
};

function buildLawyerDoc(index, spec) {
  const [
    name,
    practiceArea,
    city,
    barNumber,
    experienceYears,
    consultationFee,
    rating,
    reviewsCount,
    languages,
    portraitIdx,
  ] = spec;

  return {
    name,
    email: `lawyer${index + 1}@gmail.com`,
    barNumber,
    practiceArea,
    city,
    experienceYears,
    languages,
    consultationFee,
    rating,
    reviewsCount,
    profileViews: 120 + index * 37,
    avatarUrl: PORTRAITS[portraitIdx % PORTRAITS.length],
    bio: `${AREA_BIOS[practiceArea]} Practicing in ${city} with ${experienceYears}+ years of courtroom and advisory experience.`,
    caseStudies: AREA_CASES[practiceArea],
    achievements: [
      `Active member of ${city} Bar Association (${experienceYears}+ years)`,
      `${reviewsCount * 2}+ client consultations & matters handled`,
    ],
    certificates: [
      {
        title: "LL.B. (Hons.)",
        issuer: "Bar Council Recognized Law Faculty",
        year: String(2024 - experienceYears),
      },
      {
        title: `Specialization in ${practiceArea}`,
        issuer: "Indian Law Institute",
        year: String(2026 - Math.min(experienceYears, 6)),
      },
    ],
    sessions: [
      {
        id: `slot-${index + 1}-a`,
        day: "Mon, Wed, Fri",
        time: "11:00 AM",
        duration: "30 mins",
        mode: "Video Call",
        fee: consultationFee,
      },
      {
        id: `slot-${index + 1}-b`,
        day: "Tue, Thu, Sat",
        time: "05:30 PM",
        duration: "30 mins",
        mode: "Phone Call",
        fee: Math.max(499, consultationFee - 200),
      },
      {
        id: `slot-${index + 1}-c`,
        day: "Saturday",
        time: "02:00 PM",
        duration: "45 mins",
        mode: "In-Person",
        fee: consultationFee + 400,
      },
    ],
  };
}

/**
 * Seed fake users (20 lawyers, 10 clients, 1 admin, 2 pending lawyers) and sample
 * consultations, messages, and reviews into MongoDB. Skipped in isolated test DBs.
 */
async function seedMockLawyers() {
  const db = getDatabase();
  if (["suits_test", "suits_browser"].includes(db.databaseName)) return;

  const users = db.collection("users");
  const { passwordHash, passwordSalt } = hashPassword("suits");

  // 1. Admin account: admin@gmail.com / suits
  const adminExists = await users.findOne(
    { email: "admin@gmail.com" },
    { collation: { locale: "en", strength: 2 }, projection: { _id: 1 } },
  );
  if (adminExists) {
    await users.updateOne(
      { _id: adminExists._id },
      { $set: { passwordHash, passwordSalt } },
    );
  } else {
    await users.insertOne({
      _id: await nextId("users"),
      name: "SUITS Administrator",
      email: "admin@gmail.com",
      passwordHash,
      passwordSalt,
      role: "admin",
      status: "Active",
      createdAt: new Date(),
    });
  }

  // 2. 20 Verified Lawyers: lawyer1@gmail.com .. lawyer20@gmail.com / suits
  const lawyerIds = [];
  for (let i = 0; i < LAWYER_SPECS.length; i++) {
    const doc = buildLawyerDoc(i, LAWYER_SPECS[i]);
    const existing = await users.findOne(
      { email: doc.email },
      { collation: { locale: "en", strength: 2 }, projection: { _id: 1 } },
    );

    if (existing) {
      await users.updateOne(
        { _id: existing._id },
        { $set: { passwordHash, passwordSalt } },
      );
      lawyerIds.push(existing._id);
    } else {
      const id = await nextId("users");
      await users.insertOne({
        _id: id,
        ...doc,
        passwordHash,
        passwordSalt,
        role: "lawyer",
        status: "Verified",
        createdAt: new Date(),
      });
      lawyerIds.push(id);
    }
  }

  // 3. 2 Pending Lawyers for Admin Verification Queue: pending1@gmail.com, pending2@gmail.com / suits
  const pendingSpecs = [
    ["Adv. Kabir Sethi", "pending1@gmail.com", "D/8841/2021", "Corporate & Startup Law", "New Delhi"],
    ["Adv. Ritu Verma", "pending2@gmail.com", "UP/4920/2020", "Family Law", "Lucknow"],
  ];
  for (const [name, email, barNumber, practiceArea, city] of pendingSpecs) {
    const exists = await users.findOne(
      { email },
      { collation: { locale: "en", strength: 2 }, projection: { _id: 1 } },
    );
    if (exists) {
      await users.updateOne(
        { _id: exists._id },
        { $set: { passwordHash, passwordSalt } },
      );
    } else {
      await users.insertOne({
        _id: await nextId("users"),
        name,
        email,
        passwordHash,
        passwordSalt,
        role: "lawyer",
        barNumber,
        practiceArea,
        city,
        consultationFee: 999,
        experienceYears: 4,
        languages: ["English", "Hindi"],
        avatarUrl: PORTRAITS[0],
        bio: `Enrolled advocate practicing ${practiceArea} in ${city}.`,
        status: "Verification pending",
        createdAt: new Date(),
      });
    }
  }

  // 4. 10 Client Users: user1@gmail.com .. user10@gmail.com / suits
  const clientNames = [
    "Aarav Mehta",
    "Diya Sharma",
    "Kabir Gupta",
    "Neha Singh",
    "Pranav Reddy",
    "Riya Patel",
    "Sameer Khan",
    "Tanya Bose",
    "Varun Nair",
    "Zoya Ansari",
  ];
  const clientIds = [];
  for (let i = 0; i < clientNames.length; i++) {
    const email = `user${i + 1}@gmail.com`;
    const existing = await users.findOne(
      { email },
      { collation: { locale: "en", strength: 2 }, projection: { _id: 1 } },
    );

    if (existing) {
      await users.updateOne(
        { _id: existing._id },
        { $set: { passwordHash, passwordSalt } },
      );
      clientIds.push(existing._id);
    } else {
      const id = await nextId("users");
      await users.insertOne({
        _id: id,
        name: clientNames[i],
        email,
        passwordHash,
        passwordSalt,
        role: "client",
        barNumber: null,
        practiceArea: null,
        city: null,
        status: "Active",
        createdAt: new Date(),
      });
      clientIds.push(id);
    }
  }

  // 5. Seed realistic sample bookings, messages, and reviews if requests collection is empty.
  const requests = db.collection("requests");
  if ((await requests.countDocuments()) === 0 && clientIds.length >= 2 && lawyerIds.length >= 3) {
    const req1Id = await nextId("requests");
    await requests.insertOne({
      _id: req1Id,
      clientId: clientIds[0],
      lawyerId: lawyerIds[0],
      issue: "Builder has delayed flat handover by 18 months despite 95% payment. Need RERA refund/interest advice.",
      status: "Accepted",
      slot: { id: "slot-1-a", day: "Mon, Wed, Fri", time: "11:00 AM", duration: "30 mins", mode: "Video Call" },
      paymentMethod: "UPI",
      paymentStatus: "Paid",
      amount: 1200,
      meetingRoomId: `SUITS-ROOM-${req1Id}`,
      documents: [
        { name: "Builder_Allotment_Summary.txt", type: "text/plain", size: 142, uploadedBy: "Aarav Mehta" },
      ],
      notes: {
        summary: "Reviewed allotment letter and RERA project status. Statutory interest under Sec 18 applies.",
        nextSteps: "Send 15-day formal demand notice before filing Form M before RERA Authority.",
        updatedAt: new Date(),
      },
      createdAt: new Date(Date.now() - 86400000 * 2),
    });

    const req2Id = await nextId("requests");
    await requests.insertOne({
      _id: req2Id,
      clientId: clientIds[0],
      lawyerId: lawyerIds[1],
      issue: "Terminated without 60-day notice pay; full and final settlement pending for 45 days.",
      status: "Pending",
      slot: { id: "slot-2-a", day: "Mon, Wed, Fri", time: "11:00 AM", duration: "30 mins", mode: "Video Call" },
      paymentMethod: "Card",
      paymentStatus: "Paid",
      amount: 1500,
      createdAt: new Date(Date.now() - 3600000 * 5),
    });

    const messages = db.collection("messages");
    await messages.insertMany([
      {
        _id: await nextId("messages"),
        requestId: req1Id,
        senderId: clientIds[0],
        senderName: clientNames[0],
        senderRole: "client",
        text: "Hello Ma'am, I have attached my payment schedule summary ahead of our call.",
        createdAt: new Date(Date.now() - 86400000),
      },
      {
        _id: await nextId("messages"),
        requestId: req1Id,
        senderId: lawyerIds[0],
        senderName: LAWYER_SPECS[0][0],
        senderRole: "lawyer",
        text: "Received! Please keep your bank transaction UTR numbers handy when we join the video call.",
        createdAt: new Date(Date.now() - 43200000),
      },
    ]);

    const reviews = db.collection("reviews");
    await reviews.insertOne({
      _id: await nextId("reviews"),
      requestId: req1Id,
      clientId: clientIds[0],
      clientName: clientNames[0],
      lawyerId: lawyerIds[0],
      rating: 5,
      comment: "Very clear, structured RERA guidance and immediate actionable steps.",
      createdAt: new Date(),
    });
  }
}

module.exports = { seedMockLawyers };
