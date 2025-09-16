const express = require("express");
const router = express.Router();
const User = require("../model/user");

// GET /api/referrals/:username
router.get("/referrals/:username", async (req, res) => {
  try {
    const { username } = req.params;
    const root = await User.findOne({ username }).lean();
    if (!root) return res.status(404).json({ error: "User not found" });

    const MAX_LEVELS = 10;
    const childrenMap = {}; // parentIdStr => [ childDoc, ... ]
    let currentLevelIds = [root._id];
    const visited = new Set([root._id.toString()]);

    for (let level = 0; level < MAX_LEVELS; level++) {
      // fetch all users whose referrer is in currentLevelIds (one DB query per level)
      const children = await User.find({ referrer: { $in: currentLevelIds } })
        .select("_id username referrer")
        .lean();
      if (!children.length) break;

      const nextLevelIds = [];
      for (const c of children) {
        const parentId = c.referrer.toString();
        childrenMap[parentId] = childrenMap[parentId] || [];
        childrenMap[parentId].push(c);

        const cidStr = c._id.toString();
        if (!visited.has(cidStr)) {
          visited.add(cidStr);
          nextLevelIds.push(c._id);
        }
      }
      currentLevelIds = nextLevelIds;
    }

    // recursively build nested structure
    function buildNode(userDoc) {
      const idStr = userDoc._id ? userDoc._id.toString() : userDoc.id || "";
      const childDocs = childrenMap[idStr] || [];
      return {
        username: userDoc.username,
        referrals: childDocs.map((c) => buildNode(c)),
      };
    }

    const tree = buildNode(root);
    return res.json(tree);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
