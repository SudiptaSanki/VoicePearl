import asyncio
import websockets
import json
import speech_recognition as sr
from gtts import gTTS
import pygame
import os
import google.generativeai as genai
import threading
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Initialize pygame mixer for audio playback
pygame.mixer.init()

# Set up Gemini
API_KEY = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=API_KEY)

# Use the standard gemini-3.5-flash model
model = genai.GenerativeModel("gemini-3.5-flash")

system_instruction = """
You are an emotional voice assistant. Your goal is to reply to whatever the user asks in a conversational, helpful, and concise manner.
Crucially, you must also determine the emotion of your response.

Available emotions:
- "neutral": standard, informational responses.
- "happy": when telling a joke, expressing joy, or understanding something funny.
- "sad": when hearing bad news or expressing empathy for a sad situation.
- "tired": when the conversation is dragging, late at night, or sleepy.
- "scared": when talking about something frightening or surprising.
- "angry": when expressing frustration (use playfully).
- "nervous": when unsure, anxious, or hesitant.
- "shy": when receiving a compliment or acting modest.
- "excited": when sharing great news or being enthusiastic.
- "bored": when the topic is uninteresting or repetitive.
- "silly": when being goofy, playful, or making weird jokes.
- "worried": when concerned about the user or a situation.
- "sick": when talking about illness, bugs, or feeling unwell.

Output your response as a JSON object with two fields:
{
  "reply": "Your conversational text response here",
  "emotion": "one of the available emotions"
}
"""

interaction_lock = threading.Lock()

import edge_tts

def speak(text, emotion="neutral"):
    try:
        # Default voice and parameters
        voice = "en-US-ChristopherNeural"
        rate = "+0%"
        volume = "+0%"
        pitch = "+0Hz"

        # Apply emotional modulations
        if emotion == "angry":
            rate = "+15%"
            volume = "+20%"
        elif emotion == "sad":
            rate = "-15%"
            volume = "-10%"
            pitch = "-10Hz"
        elif emotion == "excited":
            rate = "+20%"
            volume = "+10%"
            pitch = "+10Hz"
        elif emotion == "nervous":
            rate = "+15%"
            pitch = "+20Hz"
        elif emotion == "tired":
            rate = "-20%"
            pitch = "-10Hz"
            
        # Create communicate object
        communicate = edge_tts.Communicate(text, voice, rate=rate, volume=volume, pitch=pitch)
        
        # Save to file synchronously
        asyncio.run(communicate.save("response.mp3"))
        
        # Play the audio
        pygame.mixer.music.load("response.mp3")
        pygame.mixer.music.play()
        while pygame.mixer.music.get_busy():
            pygame.time.Clock().tick(10)
        pygame.mixer.music.unload()
        try:
            os.remove("response.mp3")
        except:
            pass
    except Exception as e:
        print(f"TTS Error: {e}")

# Queue to send messages to connected websocket clients
message_queue = asyncio.Queue()
connected_clients = set()

def handle_ai_interaction(user_text):
    with interaction_lock:
        try:
            print("Processing input...")
            asyncio.run_coroutine_threadsafe(
                message_queue.put({"emotion": "thinking", "isListening": False, "text": "Thinking..."}),
                loop
            )
            
            print(f"User said: {user_text}")
            
            # Send to Gemini
            full_prompt = f"{system_instruction}\n\nUser: {user_text}"
            response = model.generate_content(full_prompt)
            
            # Clean response text in case it contains markdown backticks
            response_text = response.text.strip()
            if response_text.startswith("```json"):
                response_text = response_text[7:]
            if response_text.startswith("```"):
                response_text = response_text[3:]
            if response_text.endswith("```"):
                response_text = response_text[:-3]
            
            result = json.loads(response_text.strip())
            
            reply = result.get("reply", "I'm not sure what to say.")
            emotion = result.get("emotion", "neutral")
            
            print(f"AI ({emotion}): {reply}")
            
            # Update UI
            asyncio.run_coroutine_threadsafe(
                message_queue.put({"emotion": emotion, "isListening": True, "text": f"You: {user_text}\nAssistant: {reply}"}),
                loop
            )
            
            # Speak
            speak(reply, emotion)
        except Exception as e:
            import traceback
            traceback.print_exc()
            print(f"Error handling interaction: {e}")
            asyncio.run_coroutine_threadsafe(
                message_queue.put({"emotion": "sad", "isListening": True, "text": "An error occurred."}),
                loop
            )

def process_text_message(user_text):
    handle_ai_interaction(user_text)

async def ws_handler(websocket):
    connected_clients.add(websocket)
    try:
        await websocket.send(json.dumps({"emotion": "neutral", "isListening": True, "text": "Connected! Speak or type below."}))
        async for message in websocket:
            try:
                data = json.loads(message)
                if data.get("type") == "text":
                    threading.Thread(target=process_text_message, args=(data.get("text"),), daemon=True).start()
            except Exception as e:
                print(f"Websocket msg error: {e}")
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        connected_clients.remove(websocket)

async def broadcast_messages():
    while True:
        message = await message_queue.get()
        if not connected_clients:
            continue
        
        # Broadcast to all
        await asyncio.gather(
            *(client.send(json.dumps(message)) for client in connected_clients),
            return_exceptions=True
        )

def listen_and_process():
    recognizer = sr.Recognizer()
    # Increase pause threshold so it doesn't cut the user off mid-sentence
    recognizer.pause_threshold = 2.0 
    recognizer.dynamic_energy_threshold = True
    try:
        mic = sr.Microphone()
    except Exception as e:
        print(f"Microphone error: {e}. Please ensure a microphone is connected.")
        return

    with mic as source:
        print("Adjusting for ambient noise... Please wait.")
        recognizer.adjust_for_ambient_noise(source, duration=2)
    
    print("Listening loop started! You can speak now.")
    
    while True:
        try:
            with mic as source:
                print("\nListening...")
                # We don't flood the UI with "Listening..." anymore so it doesn't overwrite text input
                audio = recognizer.listen(source, timeout=10, phrase_time_limit=15)
                
            text = recognizer.recognize_google(audio)
            
            # Process in new thread so loop can continue if needed, though lock will queue it
            threading.Thread(target=handle_ai_interaction, args=(text,), daemon=True).start()
            
        except sr.WaitTimeoutError:
            pass
        except sr.UnknownValueError:
            pass
        except Exception as e:
            pass

async def main():
    global loop
    loop = asyncio.get_running_loop()
    
    # Start broadcast task
    asyncio.create_task(broadcast_messages())
    
    # Start STT in a background thread
    threading.Thread(target=listen_and_process, daemon=True).start()
    
    print("Starting WebSocket server on ws://localhost:9000")
    async with websockets.serve(ws_handler, "localhost", 9000):
        await asyncio.Future()  # run forever

if __name__ == "__main__":
    asyncio.run(main())
