import { useAuth } from "@/app/contexts/AuthProvider";
import { useEffect, useRef, useState } from "react";
import { MAX_PHOTOS } from "@/app/lib/personaPhotos";
import { isDemoMode } from "@/app/utils/demoMode";

const MAX_FILE_MB = 20;

const CONSTS = {
  PERSONALITY: {
    FRIENDLY: "friendly",
    PROFESSIONAL: "professional",
    CASUAL: "casual",
    ENERGIC: "energetic",
  },
};

const Tab1 = () => {
  const [images, setImages] = useState([]); // { url, name, type }
  const [shareImage, setShareImage] = useState(false);
  const [personality, setPersonality] = useState("");
  const [personaName, setPersonaName] = useState("");
  const [extraPrompt, setExtraPrompt] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);
  const { user, updateUser } = useAuth();

  // Load initial config from database
  useEffect(() => {
    const showConfig = ({ name, personality, extraPrompt, shareImage, images }) => {
      setPersonaName(name || "");
      setPersonality(personality || "");
      setExtraPrompt(extraPrompt || "");
      setShareImage(shareImage === true);
      setImages(images || []);
    };

    if (isDemoMode) {
      showConfig(user.personaSetting);
      return;
    }

    const loadConfig = async () => {
      try {
        const response = await fetch(`/api/users/persona?id=${user.uid}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        showConfig(await response.json());
      } catch (err) {
        console.error("Loading persona failed:", err);
        setError("Your settings could not be loaded. Please reload before you change anything.");
      }
    };

    if (user?.uid) {
      loadConfig();
    }
  }, [user]);

  const savePersonaSettings = async (setting) => {
    if (isDemoMode) {
      updateUser({ personaSetting: setting });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      return;
    }

    try {
      setIsSaving(true);
      setSaveSuccess(false);
      const res = await fetch(`/api/users/persona?id=${user.uid}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(setting),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000); // Hide success message after 3s
    } catch (e) {
      console.error("Saving persona failed:", e);
      setError("Your changes were not saved. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    setUploadError("");
    if (!personality) return setError("Please select a personality.");
    if (images.some((image) => !image.name.trim())) {
      return setError("Give every photo and video a name, so the assistant knows what it shows.");
    }

    setError("");
    await savePersonaSettings({ name: personaName, personality, extraPrompt, shareImage, images });
  };

  const uploadToFirebase = async (file) => {
    try {
      if (isDemoMode) {
        return URL.createObjectURL(file);
      }

      const [{ getDownloadURL, ref, uploadBytes }, { storage }] = await Promise.all([
        import("firebase/storage"),
        import("@/app/config/firebase"),
      ]);
      const storageRef = ref(
        storage,
        `medias/${file.name}-${Math.round(Math.random() * 10000000)}`
      );
      const snapshot = await uploadBytes(storageRef, file);

      const downloadURL = await getDownloadURL(snapshot.ref);

      return downloadURL;
    } catch (e) {
      console.error("Error uploading file:", e);
      throw e;
    }
  };

  const handleImageChange = async (event) => {
    const files = Array.from(event.target.files);
    event.target.value = ""; // lets the same file be picked again

    const usable = files.filter(
      (file) => /^(image|video)\//.test(file.type) && file.size <= MAX_FILE_MB * 1024 * 1024
    );
    const picked = usable.slice(0, MAX_PHOTOS - images.length);

    setUploading(true);
    const results = await Promise.allSettled(
      picked.map(async (file) => ({
        url: await uploadToFirebase(file),
        name: "",
        type: file.type.split("/")[0],
      }))
    );
    const uploaded = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
    setImages((prevImages) => [...prevImages, ...uploaded]);
    setUploading(false);

    const problems = [];
    if (usable.length < files.length) problems.push(`Only photos and videos up to ${MAX_FILE_MB} MB can be added.`);
    if (picked.length < usable.length) problems.push(`You can have up to ${MAX_PHOTOS} photos and videos.`);
    if (uploaded.length < picked.length) problems.push("Some files could not be uploaded. Please try again.");
    setUploadError(problems.join(" "));
  };

  const renameImage = (index, name) => {
    setImages((prevImages) => prevImages.map((image, i) => (i === index ? { ...image, name } : image)));
  };

  const removeImage = (index) => {
    setImages((prevImages) => prevImages.filter((_, i) => i !== index));
  };

  return (
    <>
      <div className="p-6 w-full">
        <p className="font-cabinet text-lg">Persona Name</p>
        <p className="text-gray-600 text-base">
          Set the name for your AI persona that will be used in conversations
        </p>
        <input
          type="text"
          value={personaName}
          onChange={(e) => setPersonaName(e.target.value)}
          aria-label="Persona name"
          placeholder="e.g., Sarah, Tech Support Team, Customer Service AI"
          className="mt-2 w-full px-6 py-2 h-14 rounded-full 
          border-[1px] border-Grey-600 
          hover:border-Primary-400 focus:border-Primary-400 focus:ring-2 focus:ring-Primary-200
          font-satoshi text-base text-grey-700
          bg-white transition-all duration-200 ease-in-out focus:outline-none"
        />
        <p className="font-cabinet text-lg mt-10">AI Personality</p>
        <p className="text-gray-600 text-base">
          Select the personality of your AI Persona
        </p>
        <div className="relative">
          <select
            aria-label="AI personality"
            className="mt-2 w-full px-6 py-2 h-16 rounded-full 
            border-[1px] border-Grey-600 
            hover:border-Primary-400 focus:border-Primary-400 focus:ring-2 focus:ring-Primary-200
            appearance-none cursor-pointer
            font-satoshi text-base text-gray-900
            bg-white transition-all duration-200 ease-in-out"
            value={personality}
            onChange={(e) => setPersonality(e.target.value)}
          >
            <option value="" disabled hidden>
              Select Option
            </option>
            <option value={CONSTS.PERSONALITY.FRIENDLY}>
              Friendly & Helpful
            </option>
            <option value={CONSTS.PERSONALITY.PROFESSIONAL}>
              Professional & Formal
            </option>
            <option value={CONSTS.PERSONALITY.CASUAL}>Casual & Relaxed</option>
            <option value={CONSTS.PERSONALITY.ENERGIC}>
              Energetic & Enthusiastic
            </option>
          </select>
          <div className="absolute inset-y-0 right-6 mt-2 flex items-center pointer-events-none">
            <svg
              className="h-5 w-5 text-Grey-600 transition-colors duration-200"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M5 7.5L10 12.5L15 7.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
        <>
          <p className="font-cabinet text-lg mt-10">
            About Your Business
          </p>
          <p className="text-gray-600 text-base">
            Describe what your business offers and how you want the AI to represent you. The more detail you provide, the better the AI can help sell your products/services.
          </p>
          <div
            className={`w-full h-40 pr-1 pb-1 pl-2 pt-1.5 mt-2
                      border-[1.2px] rounded-2xl resize-none 
                      focus-within:border-Primary-500 text-gray-700
                      focus:border-Primary-400 border-Grey-700`}
          >
            <textarea
              aria-label="About your business"
              value={extraPrompt}
              onChange={(e) => setExtraPrompt(e.target.value)}
              placeholder="E.g., 'I sell handmade jewelry. Focus on quality, customization, and fast shipping. Be enthusiastic about unique pieces.'"
              className="w-full h-full pr-1 pb-1 pl-2 pt-1.5 resize-none focus:outline-none text-gray-700"
            />
          </div>
        </>
        <>
          <div className="w-full flex justify-center items-center mt-10">
            <div>
              <p className="font-cabinet text-lg">
                Allow AI to Share Product Images & Videos
              </p>
              <p className="text-gray-600 text-base">
                When a customer asks to see something, the AI sends the matching photo or video from your gallery.
              </p>
            </div>
            <label className="relative inline-flex flex-shrink-0 ml-4 items-center cursor-pointer h-6">
              <input
                checked={shareImage}
                onChange={(e) => setShareImage(e.target.checked)}
                type="checkbox"
                aria-label="Allow AI to share images and videos"
                className="sr-only peer"
              />
              <div
                className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer 
                            peer-checked:after:translate-x-full peer-checked:after:border-white 
                            after:content-[''] after:absolute after:top-0.5 after:left-0.5 
                            after:bg-white after:border-gray-300 after:border after:rounded-full 
                            after:h-5 after:w-5 after:transition-all peer-checked:bg-[#65c466]"
              ></div>
            </label>
          </div>
          <div className="flex flex-col w-full mt-4">
            <div className="flex w-full items-center">
              <p className="font-cabinet text-lg">Product Gallery</p>
              <p className="text-[1rem] text-gray-600 ml-2">
                ({images.length} of {MAX_PHOTOS})
              </p>
            </div>
            <p className="text-[1rem] text-gray-600">
              Name each photo or video after what it shows. The AI uses the name to pick the right one.
            </p>
            {images.length > 0 && !shareImage && (
              <p className="mt-2 text-amber-800">Sharing is switched off, so the AI won&apos;t send these.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 mt-3">
            {images.map((image, index) => {
              const Media = image.type === "video" ? "video" : "img";
              return (
                <div key={image.url} className="relative min-w-0">
                  <Media
                    src={image.url}
                    {...(image.type === "video" ? { controls: true } : { alt: image.name || "Photo without a name" })}
                    className="w-full aspect-square object-cover rounded-[20px] shadow-md"
                  />
                  <button
                    onClick={() => removeImage(index)}
                    aria-label={`Remove ${image.name || `item ${index + 1}`}`}
                    className="absolute -top-2 -right-2 w-9 h-9 border-[5px] border-white bg-black rounded-full flex items-center justify-center text-white"
                  >
                    ×
                  </button>
                  <input
                    type="text"
                    value={image.name}
                    maxLength={80}
                    onChange={(e) => renameImage(index, e.target.value)}
                    aria-label={`Name of item ${index + 1}`}
                    placeholder="e.g., Blue sofa"
                    className="mt-2 w-full px-4 py-2 rounded-full border border-Grey-600 text-base bg-white focus:outline-none focus:border-Primary-400 focus:ring-2 focus:ring-Primary-200"
                  />
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current.click()}
            disabled={uploading || images.length >= MAX_PHOTOS}
            className="w-full mt-4 py-3 px-4 rounded-full text-Primary-500 font-medium flex justify-center items-center bg-Primary-800 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <img src="/assets/svgs/upload.svg" alt="" className="mr-2" />
            {uploading ? "Uploading..." : "Upload photos or videos"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={handleImageChange}
            multiple
          />
          {uploadError && <p role="alert" className="mt-2 text-red-700">{uploadError}</p>}
        </>

        {/* Save Button */}
        <div className="flex flex-col gap-3 mt-10 pb-10">
          {error && <p role="alert" className="text-red-700 text-center">{error}</p>}
          {saveSuccess && (
            <div role="status" className="w-full bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-full text-center">
              Persona settings saved
            </div>
          )}
          <button
            onClick={handleSave}
            disabled={isSaving || uploading}
            className={`w-full h-14 rounded-full font-satoshi font-medium text-white transition-all duration-200 ${
              isSaving
                ? "bg-gray-400 cursor-not-allowed opacity-70"
                : "bg-Primary-500 hover:opacity-90 active:scale-95"
            }`}
          >
            {isSaving ? "Saving..." : "Save Persona Settings"}
          </button>
        </div>
      </div>
    </>
  );
};

export default Tab1;
