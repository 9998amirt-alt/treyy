"use client";

import {
  archive,
  create,
  duplicate,
  getById,
  getFavorites,
  getRecentlyOpened,
  getSearch,
  getSidebar,
  getSidebarBootstrap,
  getSidebarLists,
  getTrash,
  getUserSettings,
  markOpened,
  remove,
  removeAll,
  removeCoverImage,
  removeIcon,
  reorder,
  restore,
  toggleFavorite,
  update,
  updateUserSettings,
} from "@/lib/db/actions";
import { notifyDbChange } from "@/lib/db/events";

/**
 * Client-side surface of the data layer. Same call shapes the Convex API had,
 * so components only swap their import. Every mutation runs as a server
 * action, then tells the mounted queries to reload.
 */
export const db = {
  documents: {
    getSidebar,
    getSidebarBootstrap,
    getSidebarLists,
    getTrash,
    getSearch,
    getById,
    getFavorites,
    getRecentlyOpened,
    create: async (args: { title: string; parentDocument?: string | null }) => {
      const id = await create(args);
      notifyDbChange();
      return id;
    },
    archive: async (args: { id: string }) => {
      const result = await archive(args);
      notifyDbChange();
      return result;
    },
    restore: async (args: { id: string }) => {
      const result = await restore(args);
      notifyDbChange();
      return result;
    },
    remove: async (args: { id: string }) => {
      const result = await remove(args);
      notifyDbChange();
      return result;
    },
    removeAll: async () => {
      const result = await removeAll();
      notifyDbChange();
      return result;
    },
    update: async (args: Parameters<typeof update>[0]) => {
      const result = await update(args);
      notifyDbChange();
      return result;
    },
    removeIcon: async (args: { id: string }) => {
      const result = await removeIcon(args);
      notifyDbChange();
      return result;
    },
    removeCoverImage: async (args: { id: string }) => {
      const result = await removeCoverImage(args);
      notifyDbChange();
      return result;
    },
    reorder: async (args: {
      id: string;
      parentDocument?: string | null;
      newOrder: number;
    }) => {
      const result = await reorder(args);
      notifyDbChange();
      return result;
    },
    toggleFavorite: async (args: { id: string }) => {
      const result = await toggleFavorite(args);
      notifyDbChange();
      return result;
    },
    duplicate: async (args: { id: string }) => {
      const id = await duplicate(args);
      notifyDbChange();
      return id;
    },
    markOpened: async (args: { id: string }) => {
      const result = await markOpened(args);
      // Only the "recently opened" list changes; it is patched in place from
      // the row this returns, so opening a page costs no extra read.
      notifyDbChange("recent", result);
      return result;
    },
  },
  userSettings: {
    getUserSettings,
    updateUserSettings: async (args: Parameters<typeof updateUserSettings>[0]) => {
      const result = await updateUserSettings(args);
      notifyDbChange();
      return result;
    },
  },
};
