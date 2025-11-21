import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

const RecordControl = ({
  distance,
  duration,
  speed,
  isRecording,
  isPaused,
  onRecord,
  onPause,
  onStop,
  isNavigationMode = false
}) => {
  return (
    <View style={styles.controlsContainer}>
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{distance.toFixed(2)}</Text>
          <Text style={styles.statLabel}>km</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{duration}</Text>
          <Text style={styles.statLabel}>Duration</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{speed.toFixed(1)}</Text>
          <Text style={styles.statLabel}>km/h</Text>
        </View>
      </View>

      <View style={styles.buttonRow}>
        {!isRecording ? (
          <TouchableOpacity
            style={[styles.bigButton, isNavigationMode && styles.navigationButton]}
            onPress={onRecord}
            activeOpacity={0.85}
          >
            <Icon
              name={isNavigationMode ? "navigate" : "play"}
              size={20}
              color="#fff"
              style={styles.buttonIcon}
            />
            <Text style={styles.buttonText}>
              {isNavigationMode ? "START NAVIGATION" : "START"}
            </Text>
          </TouchableOpacity>
        ) : isPaused ? (
          <>
            <TouchableOpacity
              style={[styles.smallButton, styles.whiteButton]}
              onPress={onPause}
              activeOpacity={0.85}
            >
              <Icon name="play" size={18} color="#111" style={styles.buttonIcon} />
              <Text style={[styles.buttonText, styles.textBlack]}>RESUME</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.smallButton, styles.stopButton]}
              onPress={onStop}
              activeOpacity={0.85}
            >
              <Icon name="stop" size={18} color="#fff" style={styles.buttonIcon} />
              <Text style={styles.buttonText}>FINISH</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.smallButton, styles.whiteButton]}
              onPress={onPause}
              activeOpacity={0.85}
            >
              <Icon name="pause" size={18} color="#111" style={styles.buttonIcon} />
              <Text style={[styles.buttonText, styles.textBlack]}>PAUSE</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.smallButton, styles.stopButton]}
              onPress={onStop}
              activeOpacity={0.85}
            >
              <Icon name="stop" size={18} color="#fff" style={styles.buttonIcon} />
              <Text style={styles.buttonText}>FINISH</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  controlsContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  statItem: { alignItems: 'center', flex: 1 },
  statValue: {
    fontSize: 26,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -0.8,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 4,
    letterSpacing: -0.2,
  },
  statDivider: { width: 1, height: 44, backgroundColor: '#F3F4F6' },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 56,
    marginTop: 0,
    marginVertical: 6,
    overflow: 'visible',
  },
  bigButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    minWidth: 140,
    paddingHorizontal: 36,
    borderRadius: 1000,
    backgroundColor: '#111',
  },
  smallButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 22,
    minWidth: 120,
    maxWidth: 170,
    paddingHorizontal: 20,
    marginHorizontal: 3,
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOpacity: 0.045,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  startButton: {
    backgroundColor: '#111',
  },
  whiteButton: {
    backgroundColor: '#FFF',
    borderColor: '#ECECEC',
    borderWidth: 1.5,
  },
  stopButton: {
    backgroundColor: '#111',
  },
  navigationButton: {
    backgroundColor: '#000',
    minWidth: 200,
  },
  buttonIcon: {
    marginRight: 8,
  },
  buttonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  textBlack: {
    color: '#111',
  },
});

export default RecordControl;
