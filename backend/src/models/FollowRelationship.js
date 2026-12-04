import mongoose from 'mongoose';

const followRelationshipSchema = new mongoose.Schema(
  {
    followerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    followedId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

followRelationshipSchema.index({ followerId: 1, followedId: 1 }, { unique: true });
followRelationshipSchema.index({ followedId: 1 });

export const FollowRelationship = mongoose.model('FollowRelationship', followRelationshipSchema);
