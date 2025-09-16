const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const User = require("../model/user");

// POST /api/register
router.post("/register", async (req, res) => {
  try {
    const { username, password, referralUsername } = req.body;
    if (!username || !password) {
      return res
        .status(400)
        .json({ error: "username and password are required" });
    }

    // unique username check
    const existing = await User.findOne({ username });
    if (existing)
      return res.status(400).json({ error: "username already exists" });

    const userCount = await User.countDocuments();

    let referrerUser = null;
    if (userCount > 0) {
      // After first user, referralUsername is compulsory
      if (!referralUsername) {
        return res.status(400).json({ error: "referralUsername is required" });
      }
      referrerUser = await User.findOne({ username: referralUsername });
      if (!referrerUser) {
        return res.status(400).json({ error: "referralUsername not found" });
      }
      // prevent self-referral (defensive)
      if (referralUsername === username) {
        return res.status(400).json({ error: "cannot refer yourself" });
      }
    } else {
      // first user allowed without referralUsername
    }

    // hash password
    const hashed = await bcrypt.hash(password, 10);

    // create user
    const newUser = new User({
      username,
      password: hashed,
      referrer: referrerUser ? referrerUser._id : null,
    });
    await newUser.save();

    // add to parent's children array
    if (referrerUser) {
      referrerUser.children.push(newUser._id);
      await referrerUser.save();
    }

    return res.status(201).json({ success: true, username: newUser.username });
  } catch (err) {
    console.error(err);
    // unique index collision handling
    if (err && err.code === 11000) {
      return res.status(400).json({ error: "username already exists" });
    }
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
