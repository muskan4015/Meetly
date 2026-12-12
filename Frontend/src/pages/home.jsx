
import React, { useContext, useState } from "react";
import withAuth from "../utils/withAuth";
import { useNavigate } from "react-router-dom";
import "../App.css";

import {
  Button,
  IconButton,
  TextField,
  Tooltip,
} from "@mui/material";

import RestoreIcon from "@mui/icons-material/Restore";
import AddIcon from "@mui/icons-material/Add";
import { AuthContext } from "../contexts/AuthContext";

function HomeComponent() {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState("");
  const [loading, setLoading] = useState(false);

  const { addToUserHistory } = useContext(AuthContext);

  // Join an existing meeting using its code.
  const handleJoinVideoCall = async (e) => {
    e?.preventDefault();

    const code = meetingCode.trim();

    if (!code) {
      alert("Please enter a meeting code");
      return;
    }

    setLoading(true);

    try {
      await addToUserHistory(code);
      navigate(`/${encodeURIComponent(code)}`);
    } catch (error) {
      console.error("Error saving meeting history:", error);

      // Continue to the meeting even if history saving fails.
      navigate(`/${encodeURIComponent(code)}`);
    } finally {
      setLoading(false);
    }
  };

  // Create a new meeting with a unique code.
  const handleCreateMeeting = async () => {
    const code = crypto.randomUUID().slice(0, 8);

    setLoading(true);

    try {
      await addToUserHistory(code);
    } catch (error) {
      console.error("Error saving meeting history:", error);
    } finally {
      setLoading(false);
      navigate(`/${encodeURIComponent(code)}`);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/auth");
  };

  return (
    <>
      <div className="navBar">
        <div style={{ display: "flex", alignItems: "center" }}>
          <h2>Meetly Video Call</h2>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Button
            className="createBtn"
            onClick={handleCreateMeeting}
            startIcon={<AddIcon />}
            disabled={loading}
            variant="contained"
            >
            Create New
            </Button>

          <IconButton
            onClick={() => navigate("/history")}
            aria-label="Meeting history"
          >
            <RestoreIcon />
          </IconButton>

          <span>History</span>

          <Button
            className="logoutBtn"
            onClick={handleLogout}
            variant="outlined"
            >
            Logout
            </Button>
        </div>
      </div>

      <div className="meetContainer">
        <div className="leftPanel">
          <div>
            <span className="hero-tag">WELCOME TO MEETLY</span>

            <h2 className="hero-title">
              Connect Better.
              <br />
              <span>Communicate Smarter.</span>
            </h2>

            <p className="hero-description">
              Experience seamless video calls and bring your
              conversations to life, wherever you are.
            </p>

            <form
              onSubmit={handleJoinVideoCall}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <TextField
                value={meetingCode}
                onChange={(e) => setMeetingCode(e.target.value)}
                label="Meeting Code"
                variant="outlined"
                required
              />

              <Button
                type="submit"
                variant="contained"
                disabled={loading}
                sx={{ minHeight: 56 }}
              >
                Join
              </Button>
            </form>
          </div>
        </div>

        <div className="rightPanel">
          <img src="/logo3.png" alt="Meetly logo" />
        </div>
      </div>
    </>
  );
}

export default withAuth(HomeComponent);
