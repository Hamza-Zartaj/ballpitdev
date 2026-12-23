import { collection, doc, getDoc, setDoc } from "firebase/firestore";
import { firestore } from "@/app/config/firebase";

const getById = async (collectionName, docId) =>
  (await getDoc(doc(collection(firestore, collectionName), docId))).data();

const updateOne = async (collectionName, docId, data) =>
  setDoc(doc(collection(firestore, collectionName), docId), data, { merge: true });

export { getById, updateOne };
