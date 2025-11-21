const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();

/**
 * Tự động gửi push notification khi có notification mới trong Realtime Database
 * 
 * Path: /users/{userId}/notifications/{notificationId}
 */
exports.sendNotification = functions.database
  .ref('/users/{userId}/notifications/{notificationId}')
  .onCreate(async (snapshot, context) => {
    const notification = snapshot.val();
    const userId = context.params.userId;
    const notificationId = context.params.notificationId;

    // Skip nếu notification đã được đọc hoặc không có dữ liệu
    if (notification.isRead || !notification) {
      return null;
    }

    // Skip nếu đã có flag sent để tránh duplicate
    if (notification.sent) {
      return null;
    }

    try {
      // Lấy tất cả devices của user có FCM token
      const devicesSnapshot = await admin
        .firestore()
        .collection('users')
        .doc(userId)
        .collection('devices')
        .where('fcmToken', '!=', null)
        .get();

      if (devicesSnapshot.empty) {
        console.log('No devices found for user:', userId);
        return null;
      }

      // Lấy tất cả FCM tokens
      const tokens = devicesSnapshot.docs
        .map(doc => doc.data().fcmToken)
        .filter(token => token && token.trim());

      if (tokens.length === 0) {
        console.log('No FCM tokens found for user:', userId);
        return null;
      }

      // Lấy actor photoUrl nếu có actorId
      let actorPhotoUrl = null;
      if (notification.actorId) {
        try {
          const actorDoc = await admin.firestore()
            .collection('users')
            .doc(notification.actorId)
            .get();
          
          if (actorDoc.exists) {
            const actorData = actorDoc.data();
            actorPhotoUrl = actorData.photoUrl || null;
          }
        } catch (error) {
          // Ignore error, continue without actor photo
        }
      }

      // Chuẩn bị notification payload
      const notificationPayload = {
        title: notification.title || 'New notification',
        body: notification.body || '',
      };

      // Thêm image nếu có actor photo
      if (actorPhotoUrl) {
        notificationPayload.image = actorPhotoUrl;
      }

      const message = {
        notification: notificationPayload,
        data: {
          type: notification.type || '',
          relatedId: notification.relatedId || '',
          actorId: notification.actorId || '',
          notificationId: notificationId,
        },
        android: {
          notification: {
            icon: 'ic_launcher',
            sound: 'default',
            channelId: 'mhike_notifications',
            priority: 'high',
            visibility: 'public',
          },
        },
        tokens: tokens,
      };

      // Gửi đến tất cả devices
      const response = await admin.messaging().sendEachForMulticast(message);
      
      console.log(`Successfully sent notification to ${response.successCount} devices`);
      
      // Đánh dấu đã gửi để tránh duplicate
      await snapshot.ref.update({ sent: true });
      
      // Clean up invalid tokens nếu có
      if (response.failureCount > 0) {
        console.log(`Failed to send to ${response.failureCount} devices`);
        
        const failedTokens = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            failedTokens.push(tokens[idx]);
          }
        });
        
        if (failedTokens.length > 0) {
          await cleanupInvalidTokens(userId, failedTokens);
        }
      }

      return null;
    } catch (error) {
      console.error('Error sending notification:', error);
      return null;
    }
  });

/**
 * Scheduled function để check và gửi hike reminders
 * Chạy mỗi phút để kiểm tra reminders sắp tới
 */
exports.checkHikeReminders = functions.pubsub
  .schedule('every 1 minutes')
  .onRun(async (context) => {
    try {
      const now = Date.now();
      const db = admin.database();
      
      // Lấy tất cả users
      const usersSnapshot = await admin.firestore().collection('users').get();
      
      for (const userDoc of usersSnapshot.docs) {
        const userId = userDoc.id;
        const remindersRef = db.ref(`users/${userId}/hikeScheduleReminders`);
        
        const remindersSnapshot = await remindersRef
          .orderByChild('reminderTime')
          .startAt(now - 60000) // Check last minute
          .endAt(now + 60000) // And next minute
          .once('value');
        
        if (!remindersSnapshot.exists()) {
          continue;
        }
        
        remindersSnapshot.forEach(async (reminderSnapshot) => {
          const reminder = reminderSnapshot.val();
          const reminderTime = reminder.reminderTime;
          
          // Check nếu đã đến lúc gửi (trong vòng 1 phút)
          if (Math.abs(now - reminderTime) <= 60000) {
            // Gửi notification
            await sendReminderNotification(userId, reminder);
            
            // Xóa reminder sau khi gửi
            await reminderSnapshot.ref.remove();
          }
        });
      }
      
      return null;
    } catch (error) {
      console.error('Error checking hike reminders:', error);
      return null;
    }
  });

/**
 * Helper function để gửi reminder notification
 */
async function sendReminderNotification(userId, reminder) {
  try {
    // Lấy user devices
    const devicesSnapshot = await admin
      .firestore()
      .collection('users')
      .doc(userId)
      .collection('devices')
      .where('fcmToken', '!=', null)
      .get();

    if (devicesSnapshot.empty) {
      return;
    }

    const tokens = devicesSnapshot.docs
      .map(doc => doc.data().fcmToken)
      .filter(token => token && token.trim());

    if (tokens.length === 0) {
      return;
    }

    // Tạo notification entry - sendNotification function sẽ tự động gửi push notification
    const notificationRef = admin.database().ref(`users/${userId}/notifications`).push();
    await notificationRef.set({
      title: 'Hike Reminder',
      body: `Your hike is scheduled in ${reminder.reminderTimeString || 'soon'}`,
      type: 'hike_reminder',
      relatedId: reminder.scheduleId,
      actorId: userId,
      isRead: false,
      createdAt: admin.database.ServerValue.TIMESTAMP,
    });
  } catch (error) {
    console.error('Error sending reminder notification:', error);
  }
}

/**
 * Helper function để xóa invalid FCM tokens
 */
async function cleanupInvalidTokens(userId, invalidTokens) {
  try {
    const devicesSnapshot = await admin
      .firestore()
      .collection('users')
      .doc(userId)
      .collection('devices')
      .get();

    const batch = admin.firestore().batch();
    
    devicesSnapshot.docs.forEach((doc) => {
      const device = doc.data();
      if (invalidTokens.includes(device.fcmToken)) {
        batch.update(doc.ref, { fcmToken: null });
      }
    });

    await batch.commit();
    console.log('Cleaned up invalid tokens');
  } catch (error) {
    console.error('Error cleaning up tokens:', error);
  }
}
