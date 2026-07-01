const Notification = require('../models/Notification');

// @desc    Get all notifications
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' 
      ? { is_for_admin: true } 
      : { user_id: req.user._id, is_for_admin: false };
      
    const notifications = await Notification.find(filter)
      .populate('user_id', 'name email phone')
      .sort({ createdAt: -1 });
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Clear all notifications
// @route   DELETE /api/notifications/clear
// @access  Private
const clearAllNotifications = async (req, res) => {
  try {
    const filter = req.user.role === 'admin'
      ? { is_for_admin: true }
      : { user_id: req.user._id, is_for_admin: false };

    await Notification.deleteMany(filter);
    res.json({ message: 'Notifications cleared successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Internal helper to create a notification
const createNotification = async (userId, type, message, dataId, isForAdmin = false) => {
  try {
    await Notification.create({
      user_id: userId,
      type,
      message,
      data_id: dataId,
      is_for_admin: isForAdmin,
    });
  } catch (error) {
    console.error('Failed to create notification:', error.message);
  }
};

module.exports = {
  getNotifications,
  clearAllNotifications,
  createNotification,
};
