import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Alert,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  SafeAreaView,
  PermissionsAndroid
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import notifee, { TriggerType, AndroidImportance } from '@notifee/react-native';

export default function App() {
  const [event, setEvent] = useState('');
  const [date, setDate] = useState(new Date());
  const [events, setEvents] = useState([]);
  const [show, setShow] = useState(false);
  const [mode, setMode] = useState('date');

  // Backend API URL (10.0.2.2 is usually loopback for Android Emulator. Change to your local IP if on a real device.)
  const API_URL = Platform.OS === 'android' ? 'http://10.0.2.2:5000/api/events' : 'http://localhost:5000/api/events';

  // ✅ SETUP NOTIFICATIONS ON START AND FETCH EVENTS FROM DB
  useEffect(() => {
    const setup = async () => {
      await notifee.requestPermission();

      await notifee.createChannel({
        id: 'sound_channel',
        name: 'Sound Channel',
        sound: 'default',
        importance: AndroidImportance.HIGH,
      });

      if (Platform.OS === 'android') {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
      }
    };

    const fetchEvents = async () => {
      try {
        const response = await fetch(API_URL);
        const data = await response.json();
        // Convert MySQL date strings back to Date objects
        const formattedEvents = data.map(item => ({
          ...item,
          date: new Date(item.date)
        }));
        setEvents(formattedEvents);
      } catch (error) {
        console.error("Error fetching events:", error);
      }
    };

    setup();
    fetchEvents();
  }, []);

  // ✅ FORMAT DATE & TIME
  const formatDateTime = (d) => {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} at ${hours}:${minutes}`;
  };

  // ✅ SCHEDULE LOCAL NOTIFICATION
  const scheduleNotification = async (eventDate, eventTitle) => {
    const trigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: eventDate.getTime(),
    };

    try {
      await notifee.createTriggerNotification(
        {
          title: '⏰ Event Reminder',
          body: eventTitle,
          android: {
            channelId: 'sound_channel',
          },
        },
        trigger
      );
    } catch (error) {
      console.warn("Could not schedule notification:", error);
    }
  };

  // ✅ ADD EVENT
  const addEvent = async () => {
    if (!event.trim()) {
      Alert.alert("Error", "Enter event name");
      return;
    }

    // Allow up to 1 minute in the past to account for time spent filling the form
    if (date.getTime() < Date.now() - 60000) {
      Alert.alert("Invalid Time", "Select future time");
      return;
    }

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, date: date.toISOString() }),
      });

      if (!response.ok) {
        throw new Error('Failed to save to database');
      }

      const newEvent = await response.json();
      
      // Update state converting ISO date back to Date object
      setEvents([{ ...newEvent, date: new Date(newEvent.date) }, ...events]);
      setEvent('');
      setDate(new Date());

      await scheduleNotification(date, event); // schedule notification

      Alert.alert("Success", "Reminder set and saved to DB!");
    } catch (error) {
      console.error("Error adding event:", error);
      Alert.alert("Error", `Could not connect to database. Details: ${error.message}`);
    }
  };

  // ✅ DATE & TIME PICKER HANDLER
  const onChange = (eventPicker, selectedDate) => {
    if (eventPicker.type === "dismissed") {
      setShow(false);
      return;
    }

    if (selectedDate) {
      setDate(selectedDate);
    }

    if (Platform.OS === 'android') {
      setShow(false);

      if (mode === 'date') {
        setMode('time');
        setTimeout(() => setShow(true), 200);
      } else {
        setMode('date');
      }
    }
  };

  // ✅ DELETE EVENT
  const deleteEvent = (id) => {
    Alert.alert(
      "Delete Event",
      "Are you sure you want to delete this event?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete", 
          style: "destructive", 
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/${id}`, {
                method: 'DELETE',
              });

              if (response.ok) {
                setEvents(events.filter(item => item.id !== id));
              } else {
                throw new Error("Failed to delete from DB");
              }
            } catch (error) {
              console.error("Error deleting event:", error);
              Alert.alert("Error", "Could not delete from database.");
            }
          } 
        }
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fa' }}>
      <ScrollView style={styles.container}>
        <Text style={styles.heading}>⏰ Event Reminder</Text>

        <View style={styles.card}>
          <TextInput
            placeholder="Event Name"
            value={event}
            onChangeText={setEvent}
            style={styles.input}
          />

          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={() => {
              setMode('date');
              setShow(true);
            }}
          >
            <Text>📅 {formatDateTime(date)}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.saveButton} onPress={addEvent}>
            <Text style={{ color: '#fff' }}>Add Reminder</Text>
          </TouchableOpacity>
        </View>

        {show && (
          <DateTimePicker
            value={date}
            mode={mode}
            is24Hour={true}
            display="default"
            minimumDate={new Date()}
            onChange={onChange}
          />
        )}

        <Text style={styles.subTitle}>Events</Text>

        {events.map((item) => (
          <View key={item.id} style={styles.eventItem}>
            <View>
              <Text style={{ fontSize: 16 }}>{item.event}</Text>
              <Text style={{ color: '#555' }}>{formatDateTime(item.date)}</Text>
            </View>

            <TouchableOpacity 
              style={styles.deleteButton} 
              onPress={() => deleteEvent(item.id)}
            >
              <Text style={{ color: 'white' }}>Delete</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20 },
  heading: { fontSize: 28, textAlign: 'center', marginBottom: 20 },
  card: { backgroundColor: '#fff', padding: 20, borderRadius: 10 },
  input: { borderBottomWidth: 1, marginBottom: 20 },
  datePickerButton: { marginBottom: 20 },
  saveButton: { backgroundColor: 'green', padding: 15, alignItems: 'center', borderRadius: 5 },
  subTitle: { fontSize: 20, marginTop: 20 },
  eventItem: { 
    backgroundColor: '#fff', 
    padding: 10, 
    marginTop: 10, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
  deleteButton: {
    backgroundColor: 'red',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    alignSelf: 'center'
  },
});