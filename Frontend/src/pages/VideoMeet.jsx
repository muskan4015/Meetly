
import { useParams } from "react-router-dom";
import React, { useContext, useEffect, useRef, useState } from "react";
import io from "socket.io-client";

import { Badge, IconButton, TextField, Button } from "@mui/material";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";

import styles from "../styles/videoComponent.module.css";
import server from "../environment";
import { AuthContext } from "../contexts/AuthContext";

const server_url = server;
const connections = {};

const peerConfigConnections = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" }
    ]
};

export default function VideoMeetComponent() {
    const { url } = useParams();
    const { addToUserHistory } = useContext(AuthContext);

    const socketRef = useRef(null);
    const socketIdRef = useRef(null);
    const localVideoref = useRef(null);
    const videoRef = useRef([]);

    const [videoAvailable, setVideoAvailable] = useState(true);
    const [audioAvailable, setAudioAvailable] = useState(true);
    const [video, setVideo] = useState(undefined);
    const [audio, setAudio] = useState(undefined);
    const [screen, setScreen] = useState(false);
    const [screenAvailable, setScreenAvailable] = useState(false);

    const [showModal, setModal] = useState(false);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState("");
    const [newMessages, setNewMessages] = useState(0);
    const [askForUsername, setAskForUsername] = useState(true);
    const [username, setUsername] = useState("");
    const [videos, setVideos] = useState([]);

    const videosRef = useRef([]);
    const isEndingRef = useRef(false);

    useEffect(() => {
        let cancelled = false;

        const getPermissions = async () => {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();

                if (cancelled) return;

                setVideoAvailable(
                    devices.some((device) => device.kind === "videoinput")
                );
                setAudioAvailable(
                    devices.some((device) => device.kind === "audioinput")
                );
                setScreenAvailable(
                    typeof navigator.mediaDevices.getDisplayMedia === "function"
                );
            } catch (error) {
                console.error("Could not check media devices:", error);
            }
        };

        getPermissions();

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        videosRef.current = videos;
        videoRef.current = videos;
    }, [videos]);

    const black = ({ width = 640, height = 480 } = {}) => {
        const canvas = Object.assign(document.createElement("canvas"), {
            width,
            height
        });

        const context = canvas.getContext("2d");
        context?.fillRect(0, 0, width, height);

        const stream = canvas.captureStream();
        return Object.assign(stream.getVideoTracks()[0], { enabled: false });
    };

    const silence = () => {
        const context = new AudioContext();
        const oscillator = context.createOscillator();
        const destination = oscillator.connect(
            context.createMediaStreamDestination()
        );

        oscillator.start();
        context.resume();

        return Object.assign(destination.stream.getAudioTracks()[0], {
            enabled: false
        });
    };

    const createFallbackStream = () =>
        new MediaStream([black(), silence()]);

    const stopLocalTracks = () => {
        try {
            localVideoref.current?.srcObject
                ?.getTracks()
                .forEach((track) => track.stop());
        } catch (error) {
            console.error("Error stopping local tracks:", error);
        }

        try {
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (error) {
            console.error("Error stopping stream:", error);
        }
    };

    const getUserMediaSuccess = (stream) => {
        if (isEndingRef.current) {
            stream.getTracks().forEach((track) => track.stop());
            return;
        }

        try {
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (error) {
            console.error(error);
        }

        window.localStream = stream;

        if (localVideoref.current) {
            localVideoref.current.srcObject = stream;
        }

        Object.keys(connections).forEach((id) => {
            if (id === socketIdRef.current) return;

            const connection = connections[id];
            if (!connection) return;

            connection.addStream(stream);

            connection.createOffer()
                .then((description) => connection.setLocalDescription(description))
                .then(() => {
                    socketRef.current?.emit(
                        "signal",
                        id,
                        JSON.stringify({ sdp: connection.localDescription })
                    );
                })
                .catch((error) => console.error("Offer error:", error));
        });

        stream.getTracks().forEach((track) => {
            track.onended = () => {
                if (isEndingRef.current) return;
                setVideo(false);
                setAudio(false);
            };
        });
    };

    const getUserMedia = async () => {
        if (isEndingRef.current) return;

        if (video || audio) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: Boolean(video),
                    audio: Boolean(audio)
                });

                getUserMediaSuccess(stream);
            } catch (error) {
                console.error("Unable to access camera/microphone:", error);
            }
        } else {
            try {
                window.localStream?.getTracks().forEach((track) => track.stop());
                if (localVideoref.current) {
                    localVideoref.current.srcObject = null;
                }
            } catch (error) {
                console.error(error);
            }
        }
    };

    useEffect(() => {
        if (video !== undefined && audio !== undefined) {
            getUserMedia();
        }
        // getUserMedia is intentionally triggered when the media toggles change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [video, audio]);

    const gotMessageFromServer = (fromId, messageData) => {
        try {
            const signal = JSON.parse(messageData);
            const connection = connections[fromId];

            if (!connection || fromId === socketIdRef.current) return;

            if (signal.sdp) {
                connection.setRemoteDescription(
                    new RTCSessionDescription(signal.sdp)
                )
                    .then(async () => {
                        if (signal.sdp.type === "offer") {
                            const answer = await connection.createAnswer();
                            await connection.setLocalDescription(answer);

                            socketRef.current?.emit(
                                "signal",
                                fromId,
                                JSON.stringify({ sdp: connection.localDescription })
                            );
                        }
                    })
                    .catch((error) => console.error("SDP error:", error));
            }

            if (signal.ice) {
                connection.addIceCandidate(
                    new RTCIceCandidate(signal.ice)
                ).catch((error) => console.error("ICE error:", error));
            }
        } catch (error) {
            console.error("Invalid signaling message:", error);
        }
    };

    const connectToSocketServer = () => {
        if (socketRef.current?.connected) return;

        socketRef.current = io(server_url);

        socketRef.current.on("signal", gotMessageFromServer);

        socketRef.current.on("connect", () => {
            socketIdRef.current = socketRef.current.id;
            socketRef.current.emit("join-call", window.location.href);

            socketRef.current.on("chat-message", addMessage);

            socketRef.current.on("user-left", (id) => {
                setVideos((current) =>
                    current.filter((item) => item.socketId !== id)
                );

                if (connections[id]) {
                    connections[id].close();
                    delete connections[id];
                }
            });

            socketRef.current.on("user-joined", (id, clients) => {
                clients.forEach((socketListId) => {
                    if (socketListId === socketIdRef.current) return;

                    if (!connections[socketListId]) {
                        const connection = new RTCPeerConnection(
                            peerConfigConnections
                        );

                        connections[socketListId] = connection;

                        connection.onicecandidate = (event) => {
                            if (event.candidate) {
                                socketRef.current?.emit(
                                    "signal",
                                    socketListId,
                                    JSON.stringify({ ice: event.candidate })
                                );
                            }
                        };

                        connection.onaddstream = (event) => {
                            setVideos((current) => {
                                const existing = current.find(
                                    (item) => item.socketId === socketListId
                                );

                                if (existing) {
                                    return current.map((item) =>
                                        item.socketId === socketListId
                                            ? { ...item, stream: event.stream }
                                            : item
                                    );
                                }

                                return [
                                    ...current,
                                    {
                                        socketId: socketListId,
                                        stream: event.stream
                                    }
                                ];
                            });
                        };
                    }

                    const connection = connections[socketListId];

                    if (window.localStream) {
                        connection.addStream(window.localStream);
                    }
                });

                if (id === socketIdRef.current) {
                    clients.forEach((clientId) => {
                        if (clientId === socketIdRef.current) return;

                        const connection = connections[clientId];
                        if (!connection) return;

                        connection.createOffer()
                            .then((offer) => connection.setLocalDescription(offer))
                            .then(() => {
                                socketRef.current?.emit(
                                    "signal",
                                    clientId,
                                    JSON.stringify({
                                        sdp: connection.localDescription
                                    })
                                );
                            })
                            .catch((error) => console.error("Offer error:", error));
                    });
                }
            });
        });
    };

    const getMedia = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: videoAvailable,
                audio: audioAvailable
            });

            getUserMediaSuccess(stream);
            connectToSocketServer();
        } catch (error) {
            console.error("Could not start camera/microphone:", error);

            // If permissions are unavailable, try joining with fallback tracks.
            window.localStream = createFallbackStream();
            connectToSocketServer();
        }
    };

    const handleVideo = () => setVideo((current) => !current);
    const handleAudio = () => setAudio((current) => !current);

    const getDislayMediaSuccess = (stream) => {
        try {
            window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (error) {
            console.error(error);
        }

        window.localStream = stream;

        if (localVideoref.current) {
            localVideoref.current.srcObject = stream;
        }

        Object.keys(connections).forEach((id) => {
            if (id === socketIdRef.current) return;

            const connection = connections[id];
            if (!connection) return;

            connection.addStream(stream);

            connection.createOffer()
                .then((offer) => connection.setLocalDescription(offer))
                .then(() => {
                    socketRef.current?.emit(
                        "signal",
                        id,
                        JSON.stringify({ sdp: connection.localDescription })
                    );
                })
                .catch((error) => console.error(error));
        });

        stream.getVideoTracks().forEach((track) => {
            track.onended = () => {
                setScreen(false);
            };
        });
    };

    const getDislayMedia = async () => {
        if (!screen) return;

        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: true
            });

            getDislayMediaSuccess(stream);
        } catch (error) {
            console.error("Screen sharing failed:", error);
            setScreen(false);
        }
    };

    useEffect(() => {
        if (screen) {
            getDislayMedia();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [screen]);

    const handleScreen = () => setScreen((current) => !current);

    const addMessage = (data, sender, socketIdSender) => {
        setMessages((current) => [...current, { sender, data }]);

        if (socketIdSender !== socketIdRef.current) {
            setNewMessages((current) => current + 1);
        }
    };

    const sendMessage = () => {
        if (!message.trim() || !socketRef.current) return;

        socketRef.current.emit("chat-message", message, username);
        setMessage("");
    };

    const handleEndCall = async () => {
        if (isEndingRef.current) return;
        isEndingRef.current = true;

        try {
            if (typeof addToUserHistory === "function" && url) {
                await addToUserHistory(url);
                console.log("Meeting history saved.");
            } else {
                console.warn(
                    "Meeting history was not saved: check AuthContext and meeting URL."
                );
            }
        } catch (error) {
            console.error("Failed to save meeting history:", error);
        } finally {
            stopLocalTracks();

            Object.keys(connections).forEach((id) => {
                try {
                    connections[id]?.close();
                } catch (error) {
                    console.error(error);
                }
                delete connections[id];
            });

            socketRef.current?.disconnect();
            window.location.href = "/home";
        }
    };

    const connect = async () => {
        if (!username.trim()) {
            alert("Please enter your username.");
            return;
        }

        setAskForUsername(false);
        setVideo(videoAvailable);
        setAudio(audioAvailable);
        await getMedia();
    };

    const openChat = () => {
        setModal(true);
        setNewMessages(0);
    };

    return (
        <div>
            {askForUsername ? (
                <div>
                    <h2>Enter into Lobby</h2>

                    <TextField
                        label="Username"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        variant="outlined"
                    />

                    <Button variant="contained" onClick={connect}>
                        Connect
                    </Button>

                    <div>
                        <video ref={localVideoref} autoPlay muted playsInline />
                    </div>
                </div>
            ) : (
                <div className={styles.meetVideoContainer}>
                    {showModal && (
                        <div className={styles.chatRoom}>
                            <div className={styles.chatContainer}>
                                <h1>Chat</h1>

                                <div className={styles.chattingDisplay}>
                                    {messages.length > 0 ? (
                                        messages.map((item, index) => (
                                            <div
                                                style={{ marginBottom: "20px" }}
                                                key={index}
                                            >
                                                <p style={{ fontWeight: "bold" }}>
                                                    {item.sender}
                                                </p>
                                                <p>{item.data}</p>
                                            </div>
                                        ))
                                    ) : (
                                        <p>No Messages Yet</p>
                                    )}
                                </div>

                                <div className={styles.chattingArea}>
                                    <TextField
                                        value={message}
                                        onChange={(event) =>
                                            setMessage(event.target.value)
                                        }
                                        label="Enter Your chat"
                                        variant="outlined"
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                                sendMessage();
                                            }
                                        }}
                                    />

                                    <Button variant="contained" onClick={sendMessage}>
                                        Send
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className={styles.buttonContainers}>
                        <IconButton onClick={handleVideo} style={{ color: "white" }}>
                            {video ? <VideocamIcon /> : <VideocamOffIcon />}
                        </IconButton>

                        <IconButton onClick={handleEndCall} style={{ color: "red" }}>
                            <CallEndIcon />
                        </IconButton>

                        <IconButton onClick={handleAudio} style={{ color: "white" }}>
                            {audio ? <MicIcon /> : <MicOffIcon />}
                        </IconButton>

                        {screenAvailable && (
                            <IconButton onClick={handleScreen} style={{ color: "white" }}>
                                {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                            </IconButton>
                        )}

                        <Badge badgeContent={newMessages} max={999} color="warning">
                            <IconButton
                                onClick={() => {
                                    setModal((current) => !current);
                                    setNewMessages(0);
                                }}
                                style={{ color: "white" }}
                            >
                                <ChatIcon />
                            </IconButton>
                        </Badge>
                    </div>

                    <video
                        className={styles.meetUserVideo}
                        ref={localVideoref}
                        autoPlay
                        muted
                        playsInline
                    />

                    <div className={styles.conferenceView}>
                        {videos.map((item) => (
                            <div key={item.socketId}>
                                <video
                                    data-socket={item.socketId}
                                    ref={(element) => {
                                        if (element && item.stream) {
                                            element.srcObject = item.stream;
                                        }
                                    }}
                                    autoPlay
                                    playsInline
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
