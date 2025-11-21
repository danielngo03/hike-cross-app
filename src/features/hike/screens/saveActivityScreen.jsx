import React, { useState, useContext, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  Modal,
  Keyboard,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import ImagePicker from 'react-native-image-crop-picker';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useHikeViewModel } from '../hikeViewModel';
import { optimizeTrackingSegments, getOptimizationStats } from '../../../utils/mapHelper';
import { NetworkToastContext } from '../../../../App';
import Toast from 'react-native-toast-message';

const VISIBILITY_OPTIONS = [
  { label: 'Public', value: 'public', icon: 'earth' },
  { label: 'Followers', value: 'followers', icon: 'people' },
  { label: 'Only you', value: 'private', icon: 'lock-closed' },
];

const DIFFICULTY_LEVELS = ['Easy', 'Medium', 'Hard', 'Pro'];

const ACTIVITY_TAGS = ['trail', 'mountain', 'chill', 'camp', 'nature', 'forest', 'lake', 'sprint'];

const POPULAR_MEDIA_TAGS = [
  'lake',
  'waterfall',
  'mountain',
  'forest',
  'river',
  'sunrise',
  'sunset',
  'wildlife',
  'flower',
  'view',
  'trail',
  'peak',
  'valley',
  'rock',
  'cliff',
];

const MAX_GALLERY_ITEMS = 6;

const SaveActivityScreen = ({ route }) => {
  const navigation = useNavigation();
  const trackingData = route?.params?.trackingData || null;
  const scheduleId = route?.params?.scheduleId || null;

  const { saveHike, uploadProgress } = useHikeViewModel();
  const { setSuppressNetworkToast } = useContext(NetworkToastContext);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState(null);
  const [galleryItems, setGalleryItems] = useState([]);
  const [visibility, setVisibility] = useState('');
  const [difficulty, setDifficulty] = useState('Easy');
  const [selectedActivityTags, setSelectedActivityTags] = useState([]);

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({ title: '' });
  const [visibilityDropdownOpen, setVisibilityDropdownOpen] = useState(false);
  const [difficultyDropdownOpen, setDifficultyDropdownOpen] = useState(false);
  const [editingMediaIndex, setEditingMediaIndex] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [customTagInput, setCustomTagInput] = useState('');

  useFocusEffect(
    useCallback(() => {
      setSuppressNetworkToast(true);
      return () => {
        setSuppressNetworkToast(false);
      };
    }, [setSuppressNetworkToast])
  );

  const handleBack = () => {
    DeviceEventEmitter.emit('PAUSE_RECORDING');
    navigation.goBack();
  };

  const handleDiscard = () => {
    Alert.alert(
      'Discard activity',
      'Are you sure you want to discard this activity? All progress will be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            DeviceEventEmitter.emit('RESET_MAP_SCREEN');
            navigation.navigate({
              name: 'Record',
              params: { reset: true },
              merge: true,
            });
          },
        },
      ]
    );
  };

  const handlePickCoverImage = async () => {
    try {
      const image = await ImagePicker.openPicker({
        multiple: false,
        cropping: false,
        mediaType: 'photo',
      });
      if (!image) return;
      setCoverImage({ uri: image.path, mime: image.mime });
    } catch (error) {}
  };

  const handleRemoveCoverImage = () => {
    setCoverImage(null);
  };

  const handlePickGalleryItems = async () => {
    if (galleryItems.length >= MAX_GALLERY_ITEMS) return;

    try {
      const remaining = MAX_GALLERY_ITEMS - galleryItems.length;
      const chosen = await ImagePicker.openPicker({
        multiple: true,
        cropping: false,
        mediaType: 'any',
        maxFiles: remaining,
      });
      if (!chosen) return;

      const chosenArray = Array.isArray(chosen) ? chosen : [chosen];
      const newItems = chosenArray.slice(0, remaining).map(item => ({
        type: item.mime && item.mime.startsWith('video') ? 'video' : 'image',
        uri: item.path,
        mime: item.mime,
        tags: [],
      }));

      setGalleryItems([...galleryItems, ...newItems]);
    } catch (error) {}
  };

  const handleRemoveGalleryItem = index => {
    setGalleryItems(galleryItems.filter((_, i) => i !== index));
    if (editingMediaIndex === index) {
      handleCloseMediaTagSelector();
    }
  };

  const handleOpenMediaTagSelector = index => {
    setEditingMediaIndex(index);
    setModalVisible(true);
    setCustomTagInput('');
  };

  const handlePreviousMedia = () => {
    if (editingMediaIndex > 0) {
      setEditingMediaIndex(editingMediaIndex - 1);
      setCustomTagInput('');
    }
  };

  const handleNextMedia = () => {
    if (editingMediaIndex < galleryItems.length - 1) {
      setEditingMediaIndex(editingMediaIndex + 1);
      setCustomTagInput('');
    }
  };

  const handleCloseMediaTagSelector = () => {
    setModalVisible(false);
    setEditingMediaIndex(null);
    setCustomTagInput('');
    Keyboard.dismiss();
  };

  const handleToggleMediaTag = (itemIndex, tag) => {
    const newItems = [...galleryItems];
    const currentTags = newItems[itemIndex].tags || [];

    if (currentTags.includes(tag)) {
      newItems[itemIndex].tags = currentTags.filter(t => t !== tag);
    } else {
      newItems[itemIndex].tags = [...currentTags, tag];
    }

    setGalleryItems(newItems);
  };

  const handleAddCustomTag = () => {
    if (!customTagInput.trim() || editingMediaIndex === null) return;

    const tag = customTagInput.trim().toLowerCase();
    const newItems = [...galleryItems];
    const currentTags = newItems[editingMediaIndex].tags || [];

    if (currentTags.includes(tag)) {
      setCustomTagInput('');
      return;
    }

    newItems[editingMediaIndex].tags = [...currentTags, tag];
    setGalleryItems(newItems);
    setCustomTagInput('');
  };

  const handleRemoveMediaTag = (itemIndex, tag) => {
    const newItems = [...galleryItems];
    const currentTags = newItems[itemIndex].tags || [];
    newItems[itemIndex].tags = currentTags.filter(t => t !== tag);
    setGalleryItems(newItems);
  };

  const handleToggleActivityTag = tag => {
    setSelectedActivityTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleSave = async () => {
    const nextErrors = { title: '', visibility: '' };
    if (!title.trim()) nextErrors.title = 'Title is required';
    if (!visibility) nextErrors.visibility = 'Please select visibility';
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.visibility) {
      Alert.alert('Validation Error', nextErrors.title || nextErrors.visibility);
      return;
    }

    setSaving(true);
    const saveStartTime = Date.now();

    try {
      const optimizeStart = Date.now();

      let optimizedSegments = [];
      if (trackingData?.trackingSegments && trackingData.trackingSegments.length > 0) {
        const originalSegments = trackingData.trackingSegments;

        optimizedSegments = optimizeTrackingSegments(originalSegments, {
          minDistance: 8,
          simplifyTolerance: 12,
          adaptiveFiltering: true,
          keepTurningPoints: true,
        });

        const stats = getOptimizationStats(originalSegments, optimizedSegments);
        const optimizeTime = ((Date.now() - optimizeStart) / 1000).toFixed(2);
      }

      const flattenedSegments = [];
      optimizedSegments.forEach((segment) => {
        if (Array.isArray(segment)) {
          segment.forEach((coord) => {
            if (Array.isArray(coord) && coord.length >= 2) {
              flattenedSegments.push({
                longitude: coord[0],
                latitude: coord[1],
              });
            }
          });
        }
      });

      const hikeData = {
        title: title.trim(),
        description: description.trim(),
        difficulty,
        visibility,
        tags: selectedActivityTags,
        coverImage,
        gallery: galleryItems,
        trackingSegments: flattenedSegments,
        distance: trackingData?.distance || 0,
        duration: trackingData?.duration || '00:00:00',
        scheduleId: scheduleId || null,
      };

      const result = await saveHike(hikeData);

      const totalTime = ((Date.now() - saveStartTime) / 1000).toFixed(1);

      if (result.success) {
        Alert.alert(
          'Success',
          'Activity saved successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
                DeviceEventEmitter.emit('RESET_MAP_SCREEN');
                navigation.navigate({
                  name: 'Record',
                  params: { reset: true },
                  merge: true,
                });
              },
            },
          ]
        );
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to save activity. Please try again.');
      setSaving(false);
    }
  };

  const renderCoverImage = () => {
    if (!coverImage) {
      return (
        <TouchableOpacity onPress={handlePickCoverImage} style={styles.coverPlaceholder}>
          <Icon name="camera" size={40} color="#9CA3AF" />
          <Text style={styles.coverPlaceholderText}>Add Cover</Text>
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.coverWrapper}>
        <Image source={{ uri: coverImage.uri }} style={styles.coverImage} />
        <View style={styles.coverOverlay}>
          <Text style={styles.coverLabel}>COVER</Text>
        </View>
        <TouchableOpacity onPress={handleRemoveCoverImage} style={styles.coverRemoveBtn}>
          <Icon name="close" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    );
  };

  const renderGalleryGrid = () => {
    const slots = [];

    for (let i = 0; i < galleryItems.length; i++) {
      const item = galleryItems[i];
      const hasTagsCount = item.tags?.length || 0;

      slots.push(
        <View key={`item-${i}`} style={styles.gallerySlot}>
          <TouchableOpacity
            onPress={() => handleOpenMediaTagSelector(i)}
            style={styles.galleryThumbnail}
            activeOpacity={0.8}
          >
            {item.type === 'image' ? (
              <Image source={{ uri: item.uri }} style={styles.galleryImage} />
            ) : (
              <View style={styles.galleryVideo}>
                <Icon name="film" size={28} color="#666" />
                <Text style={styles.galleryVideoLabel}>Video</Text>
              </View>
            )}

            {/* Tag indicator badge */}
            {hasTagsCount > 0 && (
              <View style={styles.tagBadge}>
                <Icon name="pricetag" size={10} color="#fff" />
                <Text style={styles.tagBadgeText}>{hasTagsCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleRemoveGalleryItem(i)}
            style={styles.galleryRemoveBtn}
          >
            <Icon name="close" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      );
    }

    if (galleryItems.length < MAX_GALLERY_ITEMS) {
      slots.push(
        <TouchableOpacity
          key="add"
          onPress={handlePickGalleryItems}
          style={styles.galleryAddSlot}
        >
          <Icon name="add" size={28} color="#9CA3AF" />
        </TouchableOpacity>
      );
    }

    for (let i = slots.length; i < MAX_GALLERY_ITEMS; i++) {
      slots.push(<View key={`placeholder-${i}`} style={styles.galleryPlaceholder} />);
    }

    return slots;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.headerBackBtn}>
          <Icon name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Save Activity</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formContainer}>
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={[styles.input, errors.title && styles.inputError]}
              value={title}
              onChangeText={text => {
                setTitle(text);
                if (errors.title) setErrors({ ...errors, title: '' });
              }}
              placeholder="Add a title..."
              placeholderTextColor="#9CA3AF"
              editable={!saving}
            />
            {errors.title ? <Text style={styles.errorText}>{errors.title}</Text> : null}
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Description</Text>
            <View style={styles.descContainer}>
              <TextInput
                style={[styles.input, styles.descInput]}
                value={description}
                onChangeText={setDescription}
                placeholder="Add a description..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                editable={!saving}
                maxLength={400}
              />
              <Text style={styles.charCount}>{description.length}/400</Text>
            </View>
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Media</Text>
            <View style={styles.mediaContainer}>
              <View style={styles.coverSection}>{renderCoverImage()}</View>

              <View style={styles.gallerySection}>{renderGalleryGrid()}</View>
            </View>
            <Text style={styles.hintText}>
              Tap on gallery photos to tag what you saw during the hike
            </Text>
          </View>

          <View style={styles.twoColumnRow}>
            <View style={styles.column}>
              <Text style={styles.label}>Visibility</Text>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => {
                  setVisibilityDropdownOpen(prev => !prev);
                  setDifficultyDropdownOpen(false);
                }}
              >
                <Text style={[styles.dropdownText, !visibility && styles.dropdownPlaceholder]}>
                  {VISIBILITY_OPTIONS.find(v => v.value === visibility)?.label || 'Select'}
                </Text>
                <Icon
                  name={visibilityDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#888"
                />
              </TouchableOpacity>
              {visibilityDropdownOpen && (
                <View style={styles.dropdownList}>
                  {VISIBILITY_OPTIONS.map(opt => (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.dropdownOption,
                        visibility === opt.value && styles.dropdownOptionActive,
                      ]}
                      onPress={() => {
                        setVisibility(opt.value);
                        setVisibilityDropdownOpen(false);
                      }}
                    >
                      <Icon name={opt.icon} size={16} color="#888" style={styles.dropdownIcon} />
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          visibility === opt.value && styles.dropdownOptionTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.column}>
              <Text style={styles.label}>Difficulty</Text>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => {
                  setDifficultyDropdownOpen(prev => !prev);
                  setVisibilityDropdownOpen(false);
                }}
              >
                <Text style={styles.dropdownText}>{difficulty}</Text>
                <Icon
                  name={difficultyDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#888"
                />
              </TouchableOpacity>
              {difficultyDropdownOpen && (
                <View style={styles.dropdownList}>
                  {DIFFICULTY_LEVELS.map(level => (
                    <TouchableOpacity
                      key={level}
                      style={[
                        styles.dropdownOption,
                        difficulty === level && styles.dropdownOptionActive,
                      ]}
                      onPress={() => {
                        setDifficulty(level);
                        setDifficultyDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          difficulty === level && styles.dropdownOptionTextActive,
                        ]}
                      >
                        {level}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>

          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Activity Tags</Text>
            <View style={styles.tagsContainer}>
              {ACTIVITY_TAGS.map(tag => (
                <TouchableOpacity
                  key={tag}
                  style={[
                    styles.tagChip,
                    selectedActivityTags.includes(tag) && styles.tagChipActive,
                  ]}
                  onPress={() => handleToggleActivityTag(tag)}
                >
                  <Text
                    style={[
                      styles.tagChipText,
                      selectedActivityTags.includes(tag) && styles.tagChipTextActive,
                    ]}
                  >
                    #{tag}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity style={styles.discardBtn} onPress={handleDiscard}>
            <Text style={styles.discardBtnText}>Discard activity</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save activity</Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={handleCloseMediaTagSelector}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Tag this media ({editingMediaIndex !== null ? editingMediaIndex + 1 : 0}/{galleryItems.length})
              </Text>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={handleCloseMediaTagSelector}>
                <Icon name="close" size={24} color="#222" />
              </TouchableOpacity>
            </View>

            {editingMediaIndex !== null && galleryItems[editingMediaIndex] && (
              <>
                <View style={styles.modalPreviewContainer}>
                  <TouchableOpacity
                    style={[styles.navBtn, styles.navBtnLeft, editingMediaIndex === 0 && styles.navBtnDisabled]}
                    onPress={handlePreviousMedia}
                    disabled={editingMediaIndex === 0}
                  >
                    <Icon name="chevron-back" size={24} color={editingMediaIndex === 0 ? '#ccc' : '#fff'} />
                  </TouchableOpacity>

                  <View style={styles.modalPreview}>
                    {galleryItems[editingMediaIndex].type === 'image' ? (
                      <Image
                        source={{ uri: galleryItems[editingMediaIndex].uri }}
                        style={styles.modalImage}
                      />
                    ) : (
                      <View style={[styles.modalImage, styles.modalVideo]}>
                        <Icon name="film" size={40} color="#666" />
                        <Text style={styles.modalVideoLabel}>Video</Text>
                      </View>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.navBtn,
                      styles.navBtnRight,
                      editingMediaIndex === galleryItems.length - 1 && styles.navBtnDisabled
                    ]}
                    onPress={handleNextMedia}
                    disabled={editingMediaIndex === galleryItems.length - 1}
                  >
                    <Icon
                      name="chevron-forward"
                      size={24}
                      color={editingMediaIndex === galleryItems.length - 1 ? '#ccc' : '#fff'}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalLabel}>Popular Tags</Text>
                <ScrollView
                  style={styles.modalTagsScroll}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.modalTagsContainer}>
                    {POPULAR_MEDIA_TAGS.map(tag => {
                      const isSelected = galleryItems[editingMediaIndex].tags?.includes(tag);
                      return (
                        <TouchableOpacity
                          key={tag}
                          style={[
                            styles.modalTagChip,
                            isSelected && styles.modalTagChipActive,
                          ]}
                          onPress={() => handleToggleMediaTag(editingMediaIndex, tag)}
                        >
                          <Text
                            style={[
                              styles.modalTagChipText,
                              isSelected && styles.modalTagChipTextActive,
                            ]}
                          >
                            {tag}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                <View style={styles.customTagSection}>
                  <Text style={styles.modalLabel}>Add Custom Tag</Text>
                  <View style={styles.customTagInputRow}>
                    <TextInput
                      style={styles.customTagInput}
                      value={customTagInput}
                      onChangeText={setCustomTagInput}
                      placeholder="Type a custom tag..."
                      placeholderTextColor="#9CA3AF"
                      onSubmitEditing={handleAddCustomTag}
                      returnKeyType="done"
                    />
                    <TouchableOpacity
                      style={[
                        styles.addCustomTagBtn,
                        !customTagInput.trim() && styles.addCustomTagBtnDisabled,
                      ]}
                      onPress={handleAddCustomTag}
                      disabled={!customTagInput.trim()}
                    >
                      <Icon
                        name="add"
                        size={20}
                        color={customTagInput.trim() ? '#fff' : '#9CA3AF'}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {galleryItems[editingMediaIndex].tags?.length > 0 && (
                  <View style={styles.selectedTagsSummary}>
                    <View style={styles.selectedTagsHeader}>
                      <Icon name="pricetag" size={14} color="#666" style={{ marginRight: 6 }} />
                      <Text style={styles.selectedTagsTitle}>Selected Tags</Text>
                    </View>
                    <View style={styles.selectedTagsList}>
                      {galleryItems[editingMediaIndex].tags.map(tag => (
                        <View key={tag} style={styles.selectedTag}>
                          <Text style={styles.selectedTagText}>{tag}</Text>
                          <TouchableOpacity
                            onPress={() => handleRemoveMediaTag(editingMediaIndex, tag)}
                            style={styles.selectedTagRemoveBtn}
                          >
                            <Icon name="close" size={14} color="#666" />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    textAlign: 'center',
  },
  headerPlaceholder: {
    width: 40,
  },

  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },

  formContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 20,
  },
  inputWrapper: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#000',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
  },
  hintText: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
    marginTop: 4,
  },

  descContainer: {
    position: 'relative',
  },
  descInput: {
    height: 110,
    textAlignVertical: 'top',
    paddingBottom: 32,
  },
  charCount: {
    position: 'absolute',
    right: 12,
    bottom: 10,
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },

  mediaContainer: {
    flexDirection: 'row',
    gap: 12,
  },

  coverSection: {
    width: 150,
    height: 150,
  },
  coverPlaceholder: {
    width: 150,
    height: 150,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  coverPlaceholderText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  coverWrapper: {
    position: 'relative',
    width: 150,
    height: 150,
  },
  coverImage: {
    width: 150,
    height: 150,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
  },
  coverOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingVertical: 6,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    alignItems: 'center',
  },
  coverLabel: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  coverRemoveBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
      },
      android: {
        elevation: 4,
      },
    }),
  },

  // Gallery Section (6 items, 3 cols x 2 rows)
  gallerySection: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignContent: 'flex-start',
  },
  gallerySlot: {
    position: 'relative',
    width: '31%', // 3 columns with gap
    aspectRatio: 1,
    maxWidth: 70,
  },
  galleryThumbnail: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
  },
  galleryVideo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  galleryVideoLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
  },
  tagBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(17, 17, 17, 0.9)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tagBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  galleryRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  galleryAddSlot: {
    width: 70,
    height: 70,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
  },

  twoColumnRow: {
    marginTop: 5,
    flexDirection: 'row',
    gap: 15,
  },
  column: {
    flex: 1,
    gap: 8,
  },

  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dropdownText: {
    fontSize: 15,
    color: '#111',
    fontWeight: '500',
  },
  dropdownPlaceholder: {
    color: '#9CA3AF',
  },
  dropdownList: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '100%',
    marginTop: 8,
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    overflow: 'hidden',
    zIndex: 999,
    elevation: 6,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownOptionActive: {
    backgroundColor: '#F0F9FF',
  },
  dropdownIcon: {
    marginRight: 8,
  },
  dropdownOptionText: {
    fontSize: 14,
    color: '#333',
  },
  dropdownOptionTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },

  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#111',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tagChipActive: {
    backgroundColor: '#111',
  },
  tagChipText: {
    color: '#111',
    fontWeight: '600',
    fontSize: 14,
  },
  tagChipTextActive: {
    color: '#fff',
  },

  discardBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#EF4444',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  discardBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#EF4444',
  },

  footer: {
    height: 100,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    elevation: 8,
  },
  saveBtn: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '85%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: -10 },
      },
      android: {
        elevation: 12,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111',
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPreviewContainer: {
    position: 'relative',
    width: '100%',
    height: 200,
    marginBottom: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPreview: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  navBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
      },
      android: {
        elevation: 5,
      },
    }),
  },
  navBtnLeft: {
    left: 8,
  },
  navBtnRight: {
    right: 8,
  },
  navBtnDisabled: {
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  modalImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
  },
  modalVideo: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  modalVideoLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },

  modalLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
    marginBottom: 10,
  },
  modalTagsScroll: {
    maxHeight: 140,
  },
  modalTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 8,
  },
  modalTagChip: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#111',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  modalTagChipActive: {
    backgroundColor: '#111',
    borderColor: '#111',
  },
  modalTagChipText: {
    color: '#111',
    fontWeight: '600',
    fontSize: 13,
  },
  modalTagChipTextActive: {
    color: '#fff',
  },

  // Custom Tag Input
  customTagSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  customTagInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  customTagInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#000',
  },
  addCustomTagBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addCustomTagBtnDisabled: {
    backgroundColor: '#E5E7EB',
  },

  selectedTagsSummary: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
  },
  selectedTagsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  selectedTagsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  selectedTagsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  selectedTagText: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
  },
  selectedTagRemoveBtn: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default SaveActivityScreen;
